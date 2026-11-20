import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PurchasingRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // Manager: Create purchasing request
  async createRequest(managerId: string, data: any) {
    // Validate delivery date is not in the past
    if (data.expectedDeliveryDate) {
      const deliveryDate = new Date(data.expectedDeliveryDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Reset time to compare dates only
      
      if (deliveryDate < today) {
        throw new BadRequestException(
          'Invalid delivery date. The delivery date cannot be earlier than today. Please select today or a future date.'
        );
      }
    }

    const count = await this.prisma.purchaseRequest.count();
    const requestNo = `PR-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    // Create the purchase request
    const createdRequest = await this.prisma.purchaseRequest.create({
      data: {
        requestNo,
        supplierId: data.supplierId,
        originId: data.originId,
        quantityKg: data.quantityKg,
        estimatedPricePerKg: data.estimatedPricePerKg,
        totalEstimated: data.quantityKg * data.estimatedPricePerKg,
        currency: data.currency || 'ETB',
        notes: data.notes,
        requestedById: managerId,
        responseDeadline: data.responseDeadline,
        qualityRequirements: data.qualityRequirements,
        expectedDeliveryDate: data.expectedDeliveryDate ? new Date(data.expectedDeliveryDate) : null,
        deliveryLocation: data.deliveryLocation,
        paymentTerms: data.paymentTerms,
        supplierStatus: 'PENDING',
      },
    });

    // Fetch the created request with relations
    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: createdRequest.id },
      include: {
        suppliers: true,
        coffee_origins: true,
        users_purchase_requests_requestedByIdTousers: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Failed to retrieve created purchase request');
    }

    // Notify supplier about new purchase request
    if (request.suppliers.userId) {
      await this.notificationsService.create({
        userId: request.suppliers.userId,
        type: 'PURCHASE_REQUEST',
        title: 'New Purchase Request',
        message: `You have a new purchase request ${requestNo} for ${data.quantityKg} kg of ${request.coffee_origins?.name || 'coffee'}`,
        entityType: 'PURCHASE_REQUEST',
        entityId: request.id,
      });
    }

    return request;
  }

  // Manager: Get all requests with filters
  async getRequestsForManager(filters?: any) {
    const where: any = {};
    
    if (filters?.supplierId) {
      where.supplierId = filters.supplierId;
    }
    
    if (filters?.status) {
      where.status = filters.status;
    }
    
    if (filters?.supplierStatus) {
      where.supplierStatus = filters.supplierStatus;
    }

    return this.prisma.purchaseRequest.findMany({
      where,
      include: {
        suppliers: true,
        coffee_origins: true,
        users_purchase_requests_requestedByIdTousers: {
          select: { name: true, employeeId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Manager: Get single request details
  async getRequestDetails(requestId: string) {
    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
      include: {
        suppliers: true,
        coffee_origins: true,
        users_purchase_requests_requestedByIdTousers: {
          select: { name: true, employeeId: true },
        },
        purchase_orders: true,
      },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    return request;
  }

  // Supplier: Get requests for logged-in supplier
  async getRequestsForSupplier(userId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    return this.prisma.purchaseRequest.findMany({
      where: { supplierId: supplier.id },
      include: {
        coffee_origins: true,
        users_purchase_requests_requestedByIdTousers: {
          select: { name: true, employeeId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Supplier: Get single request (with access control)
  async getRequestForSupplier(userId: string, requestId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
      include: {
        coffee_origins: true,
        suppliers: true,
      },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.supplierId !== supplier.id) {
      throw new ForbiddenException('Access denied to this request');
    }

    return request;
  }

  // Supplier: Accept request
  async acceptRequest(userId: string, requestId: string, notes?: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
      include: { suppliers: true, coffee_origins: true },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.supplierId !== supplier.id) {
      throw new ForbiddenException('Access denied');
    }

    if (request.supplierStatus !== 'PENDING') {
      throw new BadRequestException('Request already responded to');
    }

    const updatedRequest = await this.prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        supplierStatus: 'ACCEPTED',
        supplierResponseAt: new Date(),
        supplierResponseNotes: notes,
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });

    // Notify manager about supplier acceptance
    await this.notificationsService.create({
      userId: request.requestedById,
      type: 'SUPPLIER_RESPONSE',
      title: 'Supplier Accepted Request',
      message: `${request.suppliers.name} accepted purchase request ${request.requestNo}. You can now approve and create a PO.`,
      entityType: 'PURCHASE_REQUEST',
      entityId: request.id,
    });

    return updatedRequest;
  }

  // Supplier: Reject request
  async rejectRequest(userId: string, requestId: string, reason: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
      include: { suppliers: true },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.supplierId !== supplier.id) {
      throw new ForbiddenException('Access denied');
    }

    if (request.supplierStatus !== 'PENDING') {
      throw new BadRequestException('Request already responded to');
    }

    const updatedRequest = await this.prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        supplierStatus: 'REJECTED',
        supplierResponseAt: new Date(),
        supplierResponseNotes: reason,
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });

    // Notify manager about supplier rejection
    await this.notificationsService.create({
      userId: request.requestedById,
      type: 'SUPPLIER_RESPONSE',
      title: 'Supplier Rejected Request',
      message: `${request.suppliers.name} rejected purchase request ${request.requestNo}. Reason: ${reason}`,
      entityType: 'PURCHASE_REQUEST',
      entityId: request.id,
    });

    return updatedRequest;
  }

  // Supplier: Submit counterproposal
  async counterpropose(userId: string, requestId: string, data: any) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
      include: { suppliers: true },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.supplierId !== supplier.id) {
      throw new ForbiddenException('Access denied');
    }

    if (request.supplierStatus !== 'PENDING') {
      throw new BadRequestException('Request already responded to');
    }

    const updatedRequest = await this.prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        supplierStatus: 'COUNTERPROPOSED',
        supplierResponseAt: new Date(),
        supplierResponseNotes: data.notes,
        supplierProposedQuantityKg: data.proposedQuantityKg,
        supplierProposedPricePerKg: data.proposedPricePerKg,
        supplierProposedDeliveryDate: data.proposedDeliveryDate,
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });

    // Notify manager about counterproposal
    await this.notificationsService.create({
      userId: request.requestedById,
      type: 'SUPPLIER_RESPONSE',
      title: 'Supplier Counterproposal',
      message: `${request.suppliers.name} submitted a counterproposal for ${request.requestNo}. Proposed: ${data.proposedQuantityKg} kg @ ETB ${data.proposedPricePerKg}/kg`,
      entityType: 'PURCHASE_REQUEST',
      entityId: request.id,
    });

    return updatedRequest;
  }

  // Manager: Accept counterproposal
  async acceptCounterproposal(requestId: string, managerId: string, notes?: string) {
    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.supplierStatus !== 'COUNTERPROPOSED') {
      throw new BadRequestException('No counterproposal to accept');
    }

    return this.prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        supplierStatus: 'ACCEPTED',
        managerResponseAt: new Date(),
        managerResponseNotes: notes,
        // Update original terms with counterproposal
        quantityKg: request.supplierProposedQuantityKg || request.quantityKg,
        estimatedPricePerKg: request.supplierProposedPricePerKg || request.estimatedPricePerKg,
        totalEstimated: (request.supplierProposedQuantityKg || request.quantityKg) * 
                       (request.supplierProposedPricePerKg || request.estimatedPricePerKg),
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });
  }

  // Manager: Reject counterproposal
  async rejectCounterproposal(requestId: string, managerId: string, reason: string) {
    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.supplierStatus !== 'COUNTERPROPOSED') {
      throw new BadRequestException('No counterproposal to reject');
    }

    return this.prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        supplierStatus: 'COUNTER_REJECTED',
        managerResponseAt: new Date(),
        managerResponseNotes: reason,
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });
  }

  // Get request statistics
  async getRequestStatistics(supplierId?: string) {
    const where = supplierId ? { supplierId } : {};

    const [total, pending, accepted, rejected, counterproposed] = await Promise.all([
      this.prisma.purchaseRequest.count({ where }),
      this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'PENDING' } }),
      this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'ACCEPTED' } }),
      this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'REJECTED' } }),
      this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'COUNTERPROPOSED' } }),
    ]);

    return {
      total,
      pending,
      accepted,
      rejected,
      counterproposed,
    };
  }

  // Manager: Approve request (final approval after supplier acceptance)
  async managerApproveRequest(requestId: string, managerId: string) {
    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
      include: { suppliers: true },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.status !== 'PENDING') {
      throw new BadRequestException('Only pending requests can be approved');
    }

    // CRITICAL: Validate supplier has accepted
    if (!request.supplierStatus || request.supplierStatus === 'PENDING') {
      throw new BadRequestException(
        'Cannot approve: Supplier has not responded yet. Wait for supplier to accept the request.'
      );
    }

    if (request.supplierStatus === 'REJECTED') {
      throw new BadRequestException(
        'Cannot approve: Supplier has rejected this request.'
      );
    }

    if (request.supplierStatus === 'COUNTERPROPOSED') {
      throw new BadRequestException(
        'Cannot approve: Supplier has submitted a counterproposal. Please review and accept/reject the counterproposal first.'
      );
    }

    if (request.supplierStatus === 'COUNTER_REJECTED') {
      throw new BadRequestException(
        'Cannot approve: The counterproposal was rejected. Request cannot proceed.'
      );
    }

    if (request.supplierStatus !== 'ACCEPTED') {
      throw new BadRequestException(
        'Cannot approve: Supplier must explicitly accept the final terms before manager approval.'
      );
    }

    const updatedRequest = await this.prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        status: 'APPROVED',
        approvedById: managerId,
        approvedAt: new Date(),
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });

    // Notify supplier about manager approval
    if (request.suppliers.userId) {
      await this.notificationsService.create({
        userId: request.suppliers.userId,
        type: 'REQUEST_APPROVED',
        title: 'Purchase Request Approved',
        message: `Purchase request ${request.requestNo} has been approved. Purchase Order will be created shortly.`,
        entityType: 'PURCHASE_REQUEST',
        entityId: request.id,
      });
    }

    return updatedRequest;
  }

  // Manager: Reject request
  async managerRejectRequest(requestId: string, managerId: string, reason: string) {
    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.status !== 'PENDING') {
      throw new BadRequestException('Only pending requests can be rejected');
    }

    return this.prisma.purchaseRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        approvedById: managerId,
        approvedAt: new Date(),
        rejectionReason: reason,
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });
  }

  // Manager: Create Purchase Order from approved request
  async createPurchaseOrder(requestId: string) {
    const request = await this.prisma.purchaseRequest.findUnique({
      where: { id: requestId },
      include: { purchase_orders: true, suppliers: true },
    });

    if (!request) {
      throw new NotFoundException('Purchase request not found');
    }

    if (request.status !== 'APPROVED') {
      throw new BadRequestException('Request must be approved first');
    }

    if (request.supplierStatus !== 'ACCEPTED') {
      throw new BadRequestException(
        'Cannot create Purchase Order: Supplier must accept the request before PO creation'
      );
    }

    if (request.purchase_orders) {
      throw new BadRequestException('Purchase order already exists for this request');
    }

    const count = await this.prisma.purchaseOrder.count();
    const orderNo = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    // Use final agreed terms (already updated in main fields if counterproposal was accepted)
    const finalQuantityKg = request.quantityKg;
    const finalPricePerKg = request.estimatedPricePerKg;
    const finalTotalAmount = finalQuantityKg * finalPricePerKg;

    const purchaseOrder = await this.prisma.purchaseOrder.create({
      data: {
        orderNo,
        supplierId: request.supplierId,
        purchaseRequestId: request.id,
        quantityKg: finalQuantityKg,
        agreedPricePerKg: finalPricePerKg,
        totalAmount: finalTotalAmount,
        currency: request.currency,
        deliveryDate: request.expectedDeliveryDate,
        status: 'SENT',
        sentAt: new Date(),
        notes: `Generated from purchase request ${request.requestNo}. Quality: ${request.qualityRequirements || 'Standard'}. Delivery: ${request.deliveryLocation || 'TBD'}. Payment: ${request.paymentTerms || 'Standard terms'}.`,
      },
      include: {
        suppliers: true,
        purchase_requests: {
          include: {
            coffee_origins: true,
          },
        },
      },
    });

    // Notify supplier about PO creation
    if (request.suppliers.userId) {
      await this.notificationsService.create({
        userId: request.suppliers.userId,
        type: 'PURCHASE_ORDER',
        title: 'Purchase Order Created',
        message: `Purchase Order ${orderNo} has been created for ${finalQuantityKg} kg at ETB ${finalPricePerKg}/kg. Total: ETB ${finalTotalAmount.toLocaleString()}`,
        entityType: 'PURCHASE_ORDER',
        entityId: purchaseOrder.id,
      });
    }

    return purchaseOrder;
  }
}
