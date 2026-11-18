import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PurchasingRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  // Manager: Create purchasing request
  async createRequest(managerId: string, data: any) {
    const count = await this.prisma.purchaseRequest.count();
    const requestNo = `PR-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    return this.prisma.purchaseRequest.create({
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
        supplierStatus: 'PENDING',
      },
      include: {
        suppliers: true,
        coffee_origins: true,
      },
    });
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

    return this.prisma.purchaseRequest.update({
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

    return this.prisma.purchaseRequest.update({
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

    return this.prisma.purchaseRequest.update({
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
}
