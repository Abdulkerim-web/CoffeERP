"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ReportingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportingService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let ReportingService = ReportingService_1 = class ReportingService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(ReportingService_1.name);
    }
    async getSalesAnalytics(filter) {
        try {
            const where = {};
            if (filter.fromDate || filter.toDate) {
                where.createdAt = {};
                if (filter.fromDate)
                    where.createdAt.gte = new Date(filter.fromDate);
                if (filter.toDate)
                    where.createdAt.lte = new Date(filter.toDate);
            }
            if (filter.customerId)
                where.customerId = filter.customerId;
            const orders = await this.prisma.order.findMany({
                where,
                include: {
                    customers: { select: { name: true } },
                    order_line_items: {
                        include: { coffee_origins: { select: { name: true } } },
                    },
                },
            });
            const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
            const totalOrders = orders.length;
            const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
            const ordersByStatus = {
                draft: orders.filter((o) => o.status === 'DRAFT').length,
                confirmed: orders.filter((o) => o.status === 'CONFIRMED').length,
                inProduction: orders.filter((o) => o.status === 'IN_PRODUCTION').length,
                packed: orders.filter((o) => o.status === 'PACKED').length,
                delivered: orders.filter((o) => o.status === 'DELIVERED').length,
                cancelled: orders.filter((o) => o.status === 'CANCELLED').length,
            };
            const topCustomers = this._getTopItems(orders, 'customer', 5);
            const topOrigins = this._getTopOrigins(orders, 5);
            return {
                totalRevenue,
                totalOrders,
                avgOrderValue,
                ordersByStatus,
                topCustomers,
                topOrigins,
                period: {
                    from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                    to: filter.toDate || new Date(),
                },
            };
        }
        catch (error) {
            this.logger.error('Sales analytics error:', error);
            throw error;
        }
    }
    async getInventoryAnalytics() {
        try {
            const lots = await this.prisma.inventoryLot.findMany({
                include: {
                    coffee_origins: { select: { name: true } },
                    warehouses: { select: { name: true } },
                },
            });
            const totalStockKg = lots.reduce((sum, lot) => sum + lot.availableWeightKg, 0);
            const reservedKg = lots.reduce((sum, lot) => sum + lot.reservedWeightKg, 0);
            const lowStockItems = lots.filter((l) => l.availableWeightKg < 100);
            const stockByOrigin = this._groupByOrigin(lots);
            const stockByWarehouse = this._groupByWarehouse(lots);
            const stockByGrade = this._groupByGrade(lots);
            return {
                totalStockKg,
                reservedKg,
                availableKg: totalStockKg - reservedKg,
                lowStockCount: lowStockItems.length,
                lowStockItems: lowStockItems.map((l) => ({
                    lotNo: l.lotNo,
                    origin: l.coffee_origins?.name || '',
                    warehouse: l.warehouses?.name || '',
                    availableKg: l.availableWeightKg,
                })),
                stockByOrigin,
                stockByWarehouse,
                stockByGrade,
            };
        }
        catch (error) {
            this.logger.error('Inventory analytics error:', error);
            throw error;
        }
    }
    async getQualityAnalytics(filter) {
        try {
            const where = {};
            if (filter.fromDate || filter.toDate) {
                where.inspectedAt = {};
                if (filter.fromDate)
                    where.inspectedAt.gte = new Date(filter.fromDate);
                if (filter.toDate)
                    where.inspectedAt.lte = new Date(filter.toDate);
            }
            const inspections = await this.prisma.qualityInspection.findMany({
                where,
                include: { coffee_origins: { select: { name: true } } },
            });
            const totalInspections = inspections.length;
            const passedCount = inspections.filter((i) => i.result === 'PASSED').length;
            const rejectedCount = inspections.filter((i) => i.result === 'REJECTED').length;
            const passRate = totalInspections > 0 ? (passedCount / totalInspections) * 100 : 0;
            const avgDefects = inspections.length > 0
                ? inspections.reduce((sum, i) => sum + (i.primaryDefects + i.secondaryDefects), 0) / inspections.length
                : 0;
            const gradeDistribution = this._groupByGrade(inspections);
            return {
                totalInspections,
                passedCount,
                rejectedCount,
                passRate: passRate.toFixed(2),
                avgDefects: avgDefects.toFixed(2),
                gradeDistribution,
                period: {
                    from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                    to: filter.toDate || new Date(),
                },
            };
        }
        catch (error) {
            this.logger.error('Quality analytics error:', error);
            throw error;
        }
    }
    async getFinancialAnalytics(filter) {
        try {
            const where = {};
            if (filter.fromDate || filter.toDate) {
                where.createdAt = {};
                if (filter.fromDate)
                    where.createdAt.gte = new Date(filter.fromDate);
                if (filter.toDate)
                    where.createdAt.lte = new Date(filter.toDate);
            }
            const [orders, payments, expenses] = await Promise.all([
                this.prisma.order.findMany({ where }),
                this.prisma.paymentTransaction.findMany({ where }),
                this.prisma.expenseRecord.findMany({ where }),
            ]);
            const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
            const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);
            const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
            const netProfit = totalRevenue - totalExpenses;
            const profitMargin = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(2) : '0';
            const paymentStatus = {
                paid: orders.filter((o) => o.status === 'PAID').length,
                unpaid: orders.filter((o) => o.status !== 'PAID' && o.status !== 'CANCELLED').length,
                overdue: 0,
            };
            return {
                totalRevenue,
                totalCollected,
                totalExpenses,
                netProfit,
                profitMargin,
                collectionRate: totalRevenue > 0 ? ((totalCollected / totalRevenue) * 100).toFixed(2) : '0',
                paymentStatus,
                period: {
                    from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                    to: filter.toDate || new Date(),
                },
            };
        }
        catch (error) {
            this.logger.error('Financial analytics error:', error);
            throw error;
        }
    }
    async getRoastingAnalytics(filter) {
        try {
            const where = {};
            if (filter.fromDate || filter.toDate) {
                where.createdAt = {};
                if (filter.fromDate)
                    where.createdAt.gte = new Date(filter.fromDate);
                if (filter.toDate)
                    where.createdAt.lte = new Date(filter.toDate);
            }
            const jobs = await this.prisma.roastingJob.findMany({
                where,
                include: { roasting_batches: true },
            });
            const totalJobs = jobs.length;
            const completedJobs = jobs.filter((j) => j.status === 'COMPLETED').length;
            const failedJobs = jobs.filter((j) => j.status === 'CANCELLED').length;
            const avgYieldPercent = jobs.length > 0
                ? jobs.reduce((sum, j) => {
                    const avgBatchYield = j.roasting_batches.length > 0
                        ? j.roasting_batches.reduce((s, b) => s + (b.yieldPercent || 0), 0) / j.roasting_batches.length
                        : 0;
                    return sum + avgBatchYield;
                }, 0) / jobs.length
                : 0;
            return {
                totalJobs,
                completedJobs,
                failedJobs,
                completionRate: totalJobs > 0 ? ((completedJobs / totalJobs) * 100).toFixed(2) : '0',
                avgYieldPercent: avgYieldPercent.toFixed(2),
                period: {
                    from: filter.fromDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                    to: filter.toDate || new Date(),
                },
            };
        }
        catch (error) {
            this.logger.error('Roasting analytics error:', error);
            throw error;
        }
    }
    async getDashboardData(dashboardId) {
        try {
            const [sales, inventory, quality, financial, roasting] = await Promise.all([
                this.getSalesAnalytics({}),
                this.getInventoryAnalytics(),
                this.getQualityAnalytics({}),
                this.getFinancialAnalytics({}),
                this.getRoastingAnalytics({}),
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
        catch (error) {
            this.logger.error('Dashboard data error:', error);
            throw error;
        }
    }
    async exportReportCsv(reportType, data) {
        try {
            let csv = '';
            switch (reportType) {
                case 'sales':
                    csv = this._generateSalesCsv(data);
                    break;
                case 'inventory':
                    csv = this._generateInventoryCsv(data);
                    break;
                case 'quality':
                    csv = this._generateQualityCsv(data);
                    break;
                default:
                    throw new Error('Unknown report type');
            }
            return csv;
        }
        catch (error) {
            this.logger.error('CSV export error:', error);
            throw error;
        }
    }
    _getTopItems(items, field, limit) {
        const grouped = items.reduce((acc, item) => {
            const key = item[field]?.name || item[field];
            acc[key] = (acc[key] || 0) + item.totalAmount;
            return acc;
        }, {});
        return Object.entries(grouped)
            .map(([name, total]) => ({ name, total: total }))
            .sort((a, b) => b.total - a.total)
            .slice(0, limit);
    }
    _getTopOrigins(orders, limit) {
        const grouped = orders.reduce((acc, order) => {
            order.lineItems.forEach((item) => {
                const key = item.origin.name;
                acc[key] = (acc[key] || 0) + item.lineTotal;
            });
            return acc;
        }, {});
        return Object.entries(grouped)
            .map(([name, total]) => ({ name, total: total }))
            .sort((a, b) => b.total - a.total)
            .slice(0, limit);
    }
    _groupByOrigin(items) {
        return items.reduce((acc, item) => {
            const key = item.origin?.name || 'Unknown';
            acc[key] = (acc[key] || 0) + item.availableWeightKg;
            return acc;
        }, {});
    }
    _groupByWarehouse(items) {
        return items.reduce((acc, item) => {
            const key = item.warehouse?.name || 'Unknown';
            acc[key] = (acc[key] || 0) + item.availableWeightKg;
            return acc;
        }, {});
    }
    _groupByGrade(items) {
        return items.reduce((acc, item) => {
            const key = item.grade || 'Ungraded';
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, {});
    }
    _generateSalesCsv(data) {
        const headers = ['Metric', 'Value'];
        const rows = [
            ['Total Revenue', data.totalRevenue],
            ['Total Orders', data.totalOrders],
            ['Average Order Value', data.avgOrderValue],
            ['Draft', data.ordersByStatus.draft],
            ['Confirmed', data.ordersByStatus.confirmed],
            ['In Production', data.ordersByStatus.inProduction],
            ['Packed', data.ordersByStatus.packed],
            ['Delivered', data.ordersByStatus.delivered],
            ['Cancelled', data.ordersByStatus.cancelled],
        ];
        return [headers, ...rows].map((row) => row.join(',')).join('\n');
    }
    _generateInventoryCsv(data) {
        const headers = ['Metric', 'Value'];
        const rows = [
            ['Total Stock (kg)', data.totalStockKg],
            ['Reserved (kg)', data.reservedKg],
            ['Available (kg)', data.availableKg],
            ['Low Stock Items', data.lowStockCount],
        ];
        return [headers, ...rows].map((row) => row.join(',')).join('\n');
    }
    _generateQualityCsv(data) {
        const headers = ['Metric', 'Value'];
        const rows = [
            ['Total Inspections', data.totalInspections],
            ['Passed', data.passedCount],
            ['Rejected', data.rejectedCount],
            ['Pass Rate %', data.passRate],
            ['Avg Defects', data.avgDefects],
        ];
        return [headers, ...rows].map((row) => row.join(',')).join('\n');
    }
};
exports.ReportingService = ReportingService;
exports.ReportingService = ReportingService = ReportingService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ReportingService);
//# sourceMappingURL=reporting.service.js.map