import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SupplierPortalService {
  constructor(private readonly prisma: PrismaService) {}

  async getSupplierDashboard(userId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
      include: {
        purchase_orders: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        receiving_records: {
          orderBy: { receivedDate: 'desc' },
          take: 10,
          include: {
            quality_inspections: true,
          },
        },
      },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    // Calculate statistics
    const totalOrders = await this.prisma.purchaseOrder.count({
      where: { supplierId: supplier.id },
    });

    const pendingOrders = await this.prisma.purchaseOrder.count({
      where: { supplierId: supplier.id, status: { in: ['DRAFT', 'SENT'] } },
    });

    const completedDeliveries = await this.prisma.receivingRecord.count({
      where: { supplierId: supplier.id, status: 'CONFIRMED' },
    });

    const qualityInspections = await this.prisma.qualityInspection.findMany({
      where: {
        receiving_records: { supplierId: supplier.id },
      },
    });

    const passedInspections = qualityInspections.filter(q => q.result === 'PASSED').length;
    const qualityPassRate = qualityInspections.length > 0
      ? Math.round((passedInspections / qualityInspections.length) * 100)
      : 0;

    return {
      supplier: {
        id: supplier.id,
        supplierId: supplier.supplierId,
        name: supplier.name,
        rating: supplier.rating,
        performanceScore: supplier.performanceScore,
        onTimeDeliveryPct: supplier.onTimeDeliveryPct,
        qualityPassPct: supplier.qualityPassPct,
        origins: supplier.origins,
      },
      statistics: {
        totalOrders,
        pendingOrders,
        completedDeliveries,
        qualityPassRate,
        totalQualityInspections: qualityInspections.length,
      },
      recentOrders: supplier.purchase_orders.slice(0, 5),
      recentDeliveries: supplier.receiving_records.slice(0, 5),
    };
  }

  async getSupplierProfile(userId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    return supplier;
  }

  async getPurchaseOrders(userId: string, status?: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    return this.prisma.purchaseOrder.findMany({
      where: {
        supplierId: supplier.id,
        ...(status && { status }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getPurchaseOrderDetails(userId: string, orderId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    const order = await this.prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      include: {
        purchase_requests: {
          include: {
            coffee_origins: true,
          },
        },
        receiving_records: {
          include: {
            quality_inspections: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Purchase order not found');
    }

    if (order.supplierId !== supplier.id) {
      throw new ForbiddenException('Access denied to this purchase order');
    }

    return order;
  }

  async getDeliveries(userId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    return this.prisma.receivingRecord.findMany({
      where: { supplierId: supplier.id },
      include: {
        purchase_orders: true,
        quality_inspections: true,
      },
      orderBy: { receivedDate: 'desc' },
    });
  }

  async getQualityResults(userId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    const inspections = await this.prisma.qualityInspection.findMany({
      where: {
        receiving_records: { supplierId: supplier.id },
      },
      include: {
        receiving_records: true,
        coffee_origins: true,
        users: {
          select: {
            name: true,
            employeeId: true,
          },
        },
      },
      orderBy: { inspectedAt: 'desc' },
    });

    return inspections;
  }

  async getPaymentInformation(userId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { userId },
    });

    if (!supplier) {
      throw new NotFoundException('Supplier profile not found');
    }

    // Get purchase orders with their payment status
    const orders = await this.prisma.purchaseOrder.findMany({
      where: { supplierId: supplier.id },
      select: {
        id: true,
        orderNo: true,
        quantityKg: true,
        totalAmount: true,
        currency: true,
        status: true,
        deliveryDate: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate totals
    const totalOrderValue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const completedOrders = orders.filter(o => 
      ['DELIVERED', 'COMPLETED'].includes(o.status)
    );
    const paidAmount = completedOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingAmount = totalOrderValue - paidAmount;

    return {
      totalOrderValue,
      paidAmount,
      pendingAmount,
      orders,
    };
  }
}
