import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface DateRangeFilter {
  fromDate?: Date;
  toDate?: Date;
  customerId?: string;
}

@Injectable()
export class ReportingService {
  private readonly logger = new Logger(ReportingService.name);

  constructor(private readonly prisma: PrismaService) {}

  private buildDateRangeWhere(field: string, fromDate?: Date, toDate?: Date): Record<string, unknown> {
    if (!fromDate && !toDate) return {};
    const range: { gte?: Date; lte?: Date } = {};
    if (fromDate) range.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      if (end.getUTCHours() === 0 && end.getUTCMinutes() === 0 && end.getUTCSeconds() === 0) {
        end.setUTCHours(23, 59, 59, 999);
      }
      range.lte = end;
    }
    return { [field]: range };
  }

  /**
   * Generate sales analytics report.
   */
  async getSalesAnalytics(filter: DateRangeFilter) {
    return this.prisma.withRetry(async () => {
      const where: Record<string, unknown> = {
        ...this.buildDateRangeWhere('createdAt', filter.fromDate, filter.toDate),
      };
      if (filter.customerId) where.customerId = filter.customerId;

      const orders = await this.prisma.order.findMany({
        where,
        include: {
          customers: { select: { name: true } },
          order_line_items: {
            include: { coffee_origins: { select: { name: true } } },
          },
        },
      });

      const activeOrders = orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED');
      const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
      const totalOrders = orders.length;
      const avgOrderValue = activeOrders.length > 0 ? totalRevenue / activeOrders.length : 0;

      const ordersByStatus = {
        draft: orders.filter((o) => o.status === 'DRAFT').length,
        confirmed: orders.filter((o) => ['CONFIRMED', 'APPROVED', 'RESERVED'].includes(o.status)).length,
        inProduction: orders.filter((o) => o.status === 'IN_PRODUCTION').length,
        packed: orders.filter((o) => ['PACKED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'OUT_FOR_DELIVERY'].includes(o.status)).length,
        delivered: orders.filter((o) => ['DELIVERED', 'PAID'].includes(o.status)).length,
        cancelled: orders.filter((o) => o.status === 'CANCELLED' || o.status === 'REJECTED').length,
      };

      const topCustomers = this.aggregateTopCustomers(activeOrders, 5);
      const topOrigins = this.aggregateTopOrigins(activeOrders, 5);

      return {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalOrders,
        avgOrderValue: Number(avgOrderValue.toFixed(2)),
        ordersByStatus,
        topCustomers,
        topOrigins,
        period: {
          from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          to: filter.toDate || new Date(),
        },
      };
    }, 'ReportingService.getSalesAnalytics');
  }

  /**
   * Generate inventory analytics.
   */
  async getInventoryAnalytics() {
    return this.prisma.withRetry(async () => {
      const lots = await this.prisma.inventoryLot.findMany({
        where: { isActive: true },
        include: {
          coffee_origins: { select: { name: true } },
          warehouses: { select: { name: true } },
        },
      });

      const totalStockKg = Number(lots.reduce((sum, lot) => sum + Number(lot.totalWeightKg || 0), 0).toFixed(2));
      const reservedKg = Number(lots.reduce((sum, lot) => sum + Number(lot.reservedWeightKg || 0), 0).toFixed(2));
      const availableKg = Number(lots.reduce((sum, lot) => sum + Number(lot.availableWeightKg || 0), 0).toFixed(2));
      const lowStockItems = lots.filter((l) => Number(l.availableWeightKg || 0) < 100);

      const stockByOrigin = this.groupWeightByOrigin(lots);
      const stockByWarehouse = this.groupWeightByWarehouse(lots);
      const stockByGrade = this.groupCountByGrade(lots);

      return {
        totalStockKg,
        reservedKg,
        availableKg,
        totalLots: lots.length,
        lowStockCount: lowStockItems.length,
        lowStockItems: lowStockItems.slice(0, 15).map((l) => ({
          lotNo: l.lotNo,
          origin: l.coffee_origins?.name || 'Unknown',
          warehouse: l.warehouses?.name || 'Unknown',
          availableKg: Number(Number(l.availableWeightKg || 0).toFixed(2)),
        })),
        stockByOrigin,
        stockByWarehouse,
        stockByGrade,
      };
    }, 'ReportingService.getInventoryAnalytics');
  }

  /**
   * Generate quality analytics.
   */
  async getQualityAnalytics(filter: { fromDate?: Date; toDate?: Date }) {
    return this.prisma.withRetry(async () => {
      const where = this.buildDateRangeWhere('inspectedAt', filter.fromDate, filter.toDate);

      const inspections = await this.prisma.qualityInspection.findMany({
        where,
        include: { coffee_origins: { select: { name: true } } },
      });

      const totalInspections = inspections.length;
      const passedCount = inspections.filter((i) => i.result === 'PASSED').length;
      const rejectedCount = inspections.filter((i) => i.result === 'REJECTED').length;
      const pendingCount = inspections.filter((i) => i.result === 'PENDING').length;
      const evaluated = passedCount + rejectedCount;
      const passRate = evaluated > 0 ? (passedCount / evaluated) * 100 : 0;

      const avgDefects =
        inspections.length > 0
          ? inspections.reduce((sum, i) => sum + Number(i.primaryDefects || 0) + Number(i.secondaryDefects || 0), 0) /
            inspections.length
          : 0;

      const gradeDistribution = this.groupCountByGrade(inspections);

      return {
        totalInspections,
        passedCount,
        rejectedCount,
        pendingCount,
        passRate: passRate.toFixed(2),
        avgDefects: avgDefects.toFixed(2),
        gradeDistribution,
        period: {
          from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          to: filter.toDate || new Date(),
        },
      };
    }, 'ReportingService.getQualityAnalytics');
  }

  /**
   * Generate financial analytics.
   */
  async getFinancialAnalytics(filter: { fromDate?: Date; toDate?: Date }) {
    return this.prisma.withRetry(async () => {
      const createdAtWhere = this.buildDateRangeWhere('createdAt', filter.fromDate, filter.toDate);
      const paymentDateWhere = this.buildDateRangeWhere('paymentDate', filter.fromDate, filter.toDate);
      const expenseDateWhere = this.buildDateRangeWhere('expenseDate', filter.fromDate, filter.toDate);

      const [orders, payments, expenses, receivables] = await Promise.all([
        this.prisma.order.findMany({ where: createdAtWhere, select: { totalAmount: true, status: true } }),
        this.prisma.paymentTransaction.findMany({ where: paymentDateWhere, select: { amount: true } }),
        this.prisma.expenseRecord.findMany({
          where: { ...expenseDateWhere, status: 'APPROVED' },
          select: { amount: true },
        }),
        this.prisma.customerReceivable.findMany({
          where: createdAtWhere,
          select: { status: true, dueDate: true, totalAmount: true, balance: true },
        }),
      ]);

      const activeOrders = orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED');
      const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
      const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const netProfit = totalRevenue - totalExpenses;
      const profitMargin = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(2) : '0.00';

      const now = new Date();
      const paymentStatus = {
        paid: receivables.filter((r) => r.status === 'PAID').length,
        unpaid: receivables.filter((r) => r.status === 'UNPAID' || r.status === 'PARTIAL').length,
        overdue: receivables.filter(
          (r) => r.status === 'OVERDUE' || (r.status !== 'PAID' && r.dueDate < now),
        ).length,
      };

      return {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalCollected: Number(totalCollected.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        netProfit: Number(netProfit.toFixed(2)),
        profitMargin,
        collectionRate: totalRevenue > 0 ? ((totalCollected / totalRevenue) * 100).toFixed(2) : '0.00',
        paymentStatus,
        period: {
          from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          to: filter.toDate || new Date(),
        },
      };
    }, 'ReportingService.getFinancialAnalytics');
  }

  /**
   * Generate roasting performance analytics.
   */
  async getRoastingAnalytics(filter: { fromDate?: Date; toDate?: Date }) {
    return this.prisma.withRetry(async () => {
      const where = this.buildDateRangeWhere('createdAt', filter.fromDate, filter.toDate);

      const jobs = await this.prisma.roastingJob.findMany({
        where,
        include: {
          roasting_batches: {
            select: { yieldPercent: true, greenInputKg: true, roastedOutputKg: true },
          },
        },
      });

      const totalJobs = jobs.length;
      const completedJobs = jobs.filter((j) => j.status === 'COMPLETED').length;
      const failedJobs = jobs.filter((j) => j.status === 'CANCELLED').length;

      const allBatches = jobs.flatMap((j) => j.roasting_batches || []).filter((b) => typeof b.yieldPercent === 'number');
      const avgYieldPercent =
        allBatches.length > 0
          ? allBatches.reduce((sum, b) => sum + Number(b.yieldPercent || 0), 0) / allBatches.length
          : 0;

      return {
        totalJobs,
        completedJobs,
        failedJobs,
        totalBatches: jobs.reduce((sum, j) => sum + (j.roasting_batches?.length || 0), 0),
        completionRate: totalJobs > 0 ? ((completedJobs / totalJobs) * 100).toFixed(2) : '0.00',
        avgYieldPercent: avgYieldPercent.toFixed(2),
        period: {
          from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          to: filter.toDate || new Date(),
        },
      };
    }, 'ReportingService.getRoastingAnalytics');
  }

  /**
   * Get custom dashboard data with all analytical widgets.
   */
  async getDashboardData(dashboardId: string, filter: { fromDate?: Date; toDate?: Date } = {}) {
    const [sales, inventory, quality, financial, roasting] = await Promise.all([
      this.getSalesAnalytics(filter),
      this.getInventoryAnalytics(),
      this.getQualityAnalytics(filter),
      this.getFinancialAnalytics(filter),
      this.getRoastingAnalytics(filter),
    ]);

    return {
      dashboardId,
      widgets: [
        { id: 'sales', type: 'sales_analytics', data: sales },
        { id: 'inventory', type: 'inventory_analytics', data: inventory },
        { id: 'quality', type: 'quality_analytics', data: quality },
        { id: 'financial', type: 'financial_analytics', data: financial },
        { id: 'roasting', type: 'roasting_analytics', data: roasting },
      ],
      lastUpdated: new Date(),
    };
  }

  /**
   * Export report to CSV. Falls back to fetching live analytics when data is omitted.
   */
  async exportReportCsv(
    reportType: string,
    providedData?: Record<string, any>,
    filter: { fromDate?: Date; toDate?: Date } = {},
  ): Promise<string> {
    switch (reportType) {
      case 'sales': {
        const data = providedData?.totalRevenue !== undefined ? providedData : await this.getSalesAnalytics(filter);
        return this.toCsv([
          ['Metric', 'Value'],
          ['Total Revenue (ETB)', data.totalRevenue ?? 0],
          ['Total Orders', data.totalOrders ?? 0],
          ['Average Order Value (ETB)', data.avgOrderValue ?? 0],
          ['Draft Orders', data.ordersByStatus?.draft ?? 0],
          ['Confirmed Orders', data.ordersByStatus?.confirmed ?? 0],
          ['In Production', data.ordersByStatus?.inProduction ?? 0],
          ['Packed / Out for Delivery', data.ordersByStatus?.packed ?? 0],
          ['Delivered / Paid', data.ordersByStatus?.delivered ?? 0],
          ['Cancelled / Rejected', data.ordersByStatus?.cancelled ?? 0],
        ]);
      }
      case 'inventory': {
        const data = providedData?.totalStockKg !== undefined ? providedData : await this.getInventoryAnalytics();
        return this.toCsv([
          ['Metric', 'Value'],
          ['Total Stock (kg)', data.totalStockKg ?? 0],
          ['Reserved (kg)', data.reservedKg ?? 0],
          ['Available (kg)', data.availableKg ?? 0],
          ['Active Lots', data.totalLots ?? 0],
          ['Low Stock Items (<100kg)', data.lowStockCount ?? 0],
        ]);
      }
      case 'quality': {
        const data = providedData?.totalInspections !== undefined ? providedData : await this.getQualityAnalytics(filter);
        return this.toCsv([
          ['Metric', 'Value'],
          ['Total Inspections', data.totalInspections ?? 0],
          ['Passed', data.passedCount ?? 0],
          ['Rejected', data.rejectedCount ?? 0],
          ['Pending', data.pendingCount ?? 0],
          ['Pass Rate %', data.passRate ?? '0.00'],
          ['Avg Defects', data.avgDefects ?? '0.00'],
        ]);
      }
      case 'financial': {
        const data = providedData?.totalRevenue !== undefined ? providedData : await this.getFinancialAnalytics(filter);
        return this.toCsv([
          ['Metric', 'Value'],
          ['Total Revenue (ETB)', data.totalRevenue ?? 0],
          ['Total Collected (ETB)', data.totalCollected ?? 0],
          ['Approved Expenses (ETB)', data.totalExpenses ?? 0],
          ['Net Profit (ETB)', data.netProfit ?? 0],
          ['Profit Margin %', data.profitMargin ?? '0.00'],
          ['Collection Rate %', data.collectionRate ?? '0.00'],
          ['Paid Invoices', data.paymentStatus?.paid ?? 0],
          ['Unpaid / Partial Invoices', data.paymentStatus?.unpaid ?? 0],
          ['Overdue Invoices', data.paymentStatus?.overdue ?? 0],
        ]);
      }
      case 'roasting': {
        const data = providedData?.totalJobs !== undefined ? providedData : await this.getRoastingAnalytics(filter);
        return this.toCsv([
          ['Metric', 'Value'],
          ['Total Roasting Jobs', data.totalJobs ?? 0],
          ['Completed Jobs', data.completedJobs ?? 0],
          ['Cancelled Jobs', data.failedJobs ?? 0],
          ['Total Batches', data.totalBatches ?? 0],
          ['Completion Rate %', data.completionRate ?? '0.00'],
          ['Average Yield %', data.avgYieldPercent ?? '0.00'],
        ]);
      }
      default:
        throw new BadRequestException(`Unsupported report type: ${reportType}`);
    }
  }

  private aggregateTopCustomers(
    orders: Array<{ totalAmount: number; customers: { name: string } | null }>,
    limit: number,
  ) {
    const grouped = new Map<string, number>();
    for (const order of orders) {
      const name = order.customers?.name || 'Unknown Customer';
      grouped.set(name, Number(((grouped.get(name) || 0) + Number(order.totalAmount || 0)).toFixed(2)));
    }
    return Array.from(grouped.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);
  }

  private aggregateTopOrigins(
    orders: Array<{ order_line_items: Array<{ lineTotal: number; coffee_origins: { name: string } | null }> }>,
    limit: number,
  ) {
    const grouped = new Map<string, number>();
    for (const order of orders) {
      for (const item of order.order_line_items || []) {
        const name = item.coffee_origins?.name || 'Unknown Origin';
        grouped.set(name, Number(((grouped.get(name) || 0) + Number(item.lineTotal || 0)).toFixed(2)));
      }
    }
    return Array.from(grouped.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);
  }

  private groupWeightByOrigin(
    items: Array<{ availableWeightKg: number; coffee_origins: { name: string } | null }>,
  ): Record<string, number> {
    const result: Record<string, number> = {};
    for (const item of items) {
      const key = item.coffee_origins?.name || 'Unknown';
      result[key] = Number(((result[key] || 0) + Number(item.availableWeightKg || 0)).toFixed(2));
    }
    return result;
  }

  private groupWeightByWarehouse(
    items: Array<{ availableWeightKg: number; warehouses: { name: string } | null }>,
  ): Record<string, number> {
    const result: Record<string, number> = {};
    for (const item of items) {
      const key = item.warehouses?.name || 'Unknown';
      result[key] = Number(((result[key] || 0) + Number(item.availableWeightKg || 0)).toFixed(2));
    }
    return result;
  }

  private groupCountByGrade(items: Array<{ grade: string | null }>): Record<string, number> {
    const result: Record<string, number> = {};
    for (const item of items) {
      const key = item.grade || 'Ungraded';
      result[key] = (result[key] || 0) + 1;
    }
    return result;
  }

  private toCsv(rows: Array<Array<string | number>>): string {
    return rows
      .map((row) =>
        row
          .map((cell) => {
            const raw = String(cell ?? '');
            const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
            return `"${safe.replace(/"/g, '""')}"`;
          })
          .join(','),
      )
      .join('\n');
  }
}
