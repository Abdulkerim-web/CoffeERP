import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardKpis() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalRevenue, activeOrders, totalStock, pendingApprovals, recentActivity, topOrigins] = await Promise.all([
      this.prisma.customerReceivable.aggregate({ _sum: { totalAmount: true }, where: { createdAt: { gte: startOfMonth } } }),
      this.prisma.order.count({ where: { status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'PACKED', 'OUT_FOR_DELIVERY'] } } }),
      this.prisma.inventoryLot.aggregate({ _sum: { availableWeightKg: true }, where: { isActive: true } }),
      this.prisma.approval.count({ where: { status: 'PENDING' } }),
      this.prisma.auditLog.findMany({ take: 5, orderBy: { createdAt: 'desc' }, include: { users: { select: { name: true } } } }),
      this.prisma.inventoryLot.groupBy({
        by: ['originId'],
        _sum: { totalWeightKg: true },
        orderBy: { _sum: { totalWeightKg: 'desc' } },
        take: 5,
      }),
    ]);

    return {
      revenue: { thisMonth: totalRevenue._sum.totalAmount ?? 0 },
      activeOrders,
      totalStockKg: totalStock._sum.availableWeightKg ?? 0,
      pendingApprovals,
      recentActivity,
      topOrigins,
    };
  }

  async getSalesReport(from: Date, to: Date) {
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: from, lte: to }, status: { not: 'CANCELLED' } },
      include: {
        customers: { select: { name: true } },
        order_line_items: { include: { coffee_origins: { select: { name: true } } } },
        users_orders_createdByIdTousers: { select: { name: true } },
      },
    });
    const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
    const totalOrders = orders.length;
    return { orders, totalRevenue, totalOrders, averageOrderValue: totalOrders ? totalRevenue / totalOrders : 0 };
  }

  async getInventoryReport() {
    const lots = await this.prisma.inventoryLot.findMany({
      where: { isActive: true },
      include: { coffee_origins: { select: { name: true } }, warehouses: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const totalGreen = lots.filter(l => l.type === 'GREEN').reduce((s, l) => s + l.availableWeightKg, 0);
    const totalRoasted = lots.filter(l => l.type === 'ROASTED').reduce((s, l) => s + l.availableWeightKg, 0);
    return { lots, totalGreenKg: totalGreen, totalRoastedKg: totalRoasted, totalLots: lots.length };
  }

  async getMonthlyRevenueTrend() {
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
      const result = await this.prisma.customerReceivable.aggregate({
        _sum: { totalAmount: true },
        where: { createdAt: { gte: start, lte: end } },
      });
      months.push({
        month: start.toLocaleString('en', { month: 'short' }),
        year: start.getFullYear(),
        revenue: result._sum.totalAmount ?? 0,
      });
    }
    return months;
  }
}
