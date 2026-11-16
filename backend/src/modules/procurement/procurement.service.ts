import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePurchaseRequestDto } from './dto/create-purchase-request.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class ProcurementService {
  constructor(private readonly prisma: PrismaService) {}

  async createRequest(dto: CreatePurchaseRequestDto, requestedById: string) {
    const count = await this.prisma.purchaseRequest.count();
    const requestNo = `PR-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    const totalEstimated = dto.quantityKg * dto.estimatedPricePerKg;
    return this.prisma.purchaseRequest.create({
      data: { requestNo, ...dto, totalEstimated, requestedById },
      include: { suppliers: true, coffee_origins: true, users_purchase_requests_requestedByIdTousers: { select: { name: true } } },
    });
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
    return this.prisma.purchaseRequest.update({
      where: { id },
      data: { status: 'APPROVED', approvedById, approvedAt: new Date() },
    });
  }

  async rejectRequest(id: string, approvedById: string, reason: string) {
    const req = await this.prisma.purchaseRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Purchase request not found.');
    if (req.status !== 'PENDING') throw new BadRequestException('Only pending requests can be rejected.');
    return this.prisma.purchaseRequest.update({
      where: { id },
      data: { status: 'REJECTED', approvedById, approvedAt: new Date(), rejectionReason: reason },
    });
  }

  async createPurchaseOrder(purchaseRequestId: string) {
    const req = await this.prisma.purchaseRequest.findUnique({
      where: { id: purchaseRequestId },
      include: { purchase_orders: true },
    });
    if (!req) throw new NotFoundException('Purchase request not found.');
    if (req.status !== 'APPROVED') throw new BadRequestException('Request must be approved first.');
    if (req.purchase_orders) throw new BadRequestException('Purchase order already created for this request.');
    const count = await this.prisma.purchaseOrder.count();
    const orderNo = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.purchaseOrder.create({
      data: {
        orderNo,
        supplierId: req.supplierId,
        purchaseRequestId: req.id,
        quantityKg: req.quantityKg,
        agreedPricePerKg: req.estimatedPricePerKg,
        totalAmount: req.totalEstimated,
      },
      include: { suppliers: true, purchase_requests: true },
    });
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
}
