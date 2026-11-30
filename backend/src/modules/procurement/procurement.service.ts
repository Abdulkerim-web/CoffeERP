import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePurchaseRequestDto } from './dto/create-purchase-request.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async createRequest(dto: CreatePurchaseRequestDto, requestedById: string) {
    const count = await this.prisma.purchaseRequest.count();
    const requestNo = `PR-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    const totalEstimated = dto.quantityKg * dto.estimatedPricePerKg;
    const created = await this.prisma.purchaseRequest.create({
      data: { requestNo, ...dto, totalEstimated, requestedById },
      include: { suppliers: true, coffee_origins: true, users_purchase_requests_requestedByIdTousers: { select: { name: true } } },
    });
    await this.notificationsService?.notifyManagersActionRequired({
      type: 'PURCHASE_REQUEST',
      title: `Purchase Request Created — ${created.requestNo}`,
      message: `${created.users_purchase_requests_requestedByIdTousers?.name || 'Staff'} created purchase request ${created.requestNo} (${dto.quantityKg} kg ${created.coffee_origins?.name || ''}).`,
      entityType: 'PURCHASE_REQUEST',
      entityId: created.id,
    });
    return created;
  }

  async findAllRequests(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.purchaseRequest.findMany({
        skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: { suppliers: { select: { name: true } }, coffee_origins: { select: { name: true } }, users_purchase_requests_requestedByIdTousers: { select: { name: true } } },
      }),
      this.prisma.purchaseRequest.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async approveRequest(id: string, approvedById: string) {
    const req = await this.prisma.purchaseRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Purchase request not found.');
    if (req.status !== 'PENDING') throw new BadRequestException('Only pending requests can be approved.');
    
    // CRITICAL: Prevent approval before supplier acceptance
    if (!req.supplierStatus || req.supplierStatus === 'PENDING') {
      throw new BadRequestException(
        'Cannot approve: Supplier has not responded yet. Wait for supplier to accept the request.'
      );
    }
    
    if (req.supplierStatus === 'REJECTED') {
      throw new BadRequestException(
        'Cannot approve: Supplier has rejected this request.'
      );
    }
    
    if (req.supplierStatus === 'COUNTERPROPOSED') {
      throw new BadRequestException(
        'Cannot approve: Supplier has submitted a counterproposal. Please review and accept/reject the counterproposal first.'
      );
    }
    
    if (req.supplierStatus === 'COUNTER_REJECTED') {
      throw new BadRequestException(
        'Cannot approve: The counterproposal was rejected. Request cannot proceed.'
      );
    }
    
    // Only allow approval if supplierStatus === 'ACCEPTED'
    if (req.supplierStatus !== 'ACCEPTED') {
      throw new BadRequestException(
        'Cannot approve: Supplier must explicitly accept the final terms before manager approval.'
      );
    }
    
    const updated = await this.prisma.purchaseRequest.update({
      where: { id },
      data: { status: 'APPROVED', approvedById, approvedAt: new Date() },
    });
    await this.notificationsService?.resolveActionableNotifications('PURCHASE_REQUEST', id);
    return updated;
  }

  async rejectRequest(id: string, approvedById: string, reason: string) {
    const req = await this.prisma.purchaseRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Purchase request not found.');
    if (req.status !== 'PENDING') throw new BadRequestException('Only pending requests can be rejected.');
    const updated = await this.prisma.purchaseRequest.update({
      where: { id },
      data: { status: 'REJECTED', approvedById, approvedAt: new Date(), rejectionReason: reason },
    });
    await this.notificationsService?.resolveActionableNotifications('PURCHASE_REQUEST', id);
    return updated;
  }

  async createPurchaseOrder(purchaseRequestId: string) {
    const req = await this.prisma.purchaseRequest.findUnique({
      where: { id: purchaseRequestId },
      include: { purchase_orders: true },
    });
    if (!req) throw new NotFoundException('Purchase request not found.');
    if (req.status !== 'APPROVED') throw new BadRequestException('Request must be approved first.');
    
    // CRITICAL: Verify supplier accepted before creating PO
    if (req.supplierStatus !== 'ACCEPTED') {
      throw new BadRequestException(
        'Cannot create Purchase Order: Supplier must accept the request before PO creation.'
      );
    }
    
    if (req.purchase_orders) throw new BadRequestException('Purchase order already created for this request.');
    
    const count = await this.prisma.purchaseOrder.count();
    const orderNo = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    
    // Use final agreed terms (negotiated if counterproposal was accepted)
    const finalQuantityKg = req.quantityKg; // Already updated by acceptCounterproposal if applicable
    const finalPricePerKg = req.estimatedPricePerKg; // Already updated by acceptCounterproposal if applicable
    const finalTotalAmount = finalQuantityKg * finalPricePerKg;
    
    const po = await this.prisma.purchaseOrder.create({
      data: {
        orderNo,
        supplierId: req.supplierId,
        purchaseRequestId: req.id,
        quantityKg: finalQuantityKg,
        agreedPricePerKg: finalPricePerKg,
        totalAmount: finalTotalAmount,
        status: 'SENT',
        sentAt: new Date(),
      },
      include: {
        suppliers: true,
        purchase_requests: { include: { coffee_origins: true } },
      },
    });

    await this.notificationsService?.notifyPurchaseOrderCreated(po);
    return po;
  }

  async findAllOrders(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.purchaseOrder.findMany({
        skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: { suppliers: { select: { name: true } } },
      }),
      this.prisma.purchaseOrder.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  /**
   * Get outstanding Purchase Orders (SENT status, not fully received)
   * These are POs available for receiving
   */
  async getOutstandingPOs() {
    return this.prisma.purchaseOrder.findMany({
      where: {
        status: { in: ['SENT', 'PARTIALLY_RECEIVED'] }, // Sent and partially received POs
      },
      orderBy: { createdAt: 'desc' },
      include: {
        suppliers: {
          select: { id: true, name: true, email: true, phone: true },
        },
        purchase_requests: {
          include: {
            coffee_origins: {
              select: { id: true, name: true, code: true, region: true },
            },
          },
        },
        receiving_records: {
          select: { id: true, grnNo: true, netWeightKg: true, acceptedWeightKg: true, status: true },
        },
      },
    });
  }

  /**
   * Get a single Purchase Order with full details for receiving
   */
  async getPOForReceiving(poId: string) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: {
        suppliers: true,
        purchase_requests: {
          include: {
            coffee_origins: true,
          },
        },
        receiving_records: {
          select: { id: true, grnNo: true, netWeightKg: true, acceptedWeightKg: true, status: true, createdAt: true },
        },
      },
    });

    if (!po) {
      throw new NotFoundException('Purchase Order not found');
    }

    // Calculate accepted quantity (supports both ACCEPTED and legacy CONFIRMED)
    const receivedQty = po.receiving_records
      .filter(r => ['ACCEPTED', 'CONFIRMED'].includes(r.status))
      .reduce((sum, r) => sum + (r.acceptedWeightKg || r.netWeightKg), 0);

    const remainingQty = Math.max(0, po.quantityKg - receivedQty);

    return {
      ...po,
      receivedQuantity: receivedQty,
      remainingQuantity: remainingQty,
      isFullyReceived: remainingQty <= 0,
    };
  }
}
