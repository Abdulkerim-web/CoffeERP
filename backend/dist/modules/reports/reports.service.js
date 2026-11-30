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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let ReportsService = class ReportsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getDashboardKpis() {
        return this.prisma.withRetry(async () => {
            const now = new Date();
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const [totalRevenue, activeOrders, pendingApprovals] = await Promise.all([
                this.prisma.customerReceivable.aggregate({ _sum: { totalAmount: true }, where: { createdAt: { gte: startOfMonth } } }),
                this.prisma.order.count({ where: { status: { in: ['CONFIRMED', 'APPROVED', 'IN_PRODUCTION', 'PACKED', 'OUT_FOR_DELIVERY'] } } }),
                this.prisma.approval.count({ where: { status: 'PENDING' } }),
            ]);
            const [acceptedLots, recentActivity, orderCountsByStatus] = await Promise.all([
                this.prisma.inventoryLot.findMany({
                    where: {
                        isActive: true,
                        OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
                    },
                    include: {
                        coffee_origins: { select: { id: true, name: true } },
                        receiving_records: { select: { purchase_orders: { select: { agreedPricePerKg: true } } } },
                    },
                }),
                this.prisma.auditLog.findMany({ take: 5, orderBy: { createdAt: 'desc' }, include: { users: { select: { name: true } } } }),
                this.prisma.order.groupBy({ by: ['status'], _count: { id: true } }),
            ]);
            const [machines, warehousesCount, pendingOrdersCount] = await Promise.all([
                this.prisma.machine.findMany({ take: 6, orderBy: { machineId: 'asc' }, select: { id: true, name: true, status: true, type: true } }),
                this.prisma.warehouse.count({ where: { isActive: true } }),
                this.prisma.order.count({ where: { status: 'PENDING_APPROVAL' } }),
            ]);
            const totalStockKg = Number(acceptedLots.reduce((s, l) => s + l.availableWeightKg, 0).toFixed(2));
            const totalInventoryValueETB = Number(acceptedLots.reduce((s, l) => {
                const unitCost = l.pricePerKg ?? l.receiving_records?.purchase_orders?.agreedPricePerKg ?? 0;
                return s + l.availableWeightKg * unitCost;
            }, 0).toFixed(2));
            const originMap = new Map();
            for (const l of acceptedLots) {
                const prev = originMap.get(l.originId) || { originId: l.originId, name: l.coffee_origins.name, availableKg: 0, totalKg: 0 };
                prev.availableKg = Number((prev.availableKg + l.availableWeightKg).toFixed(2));
                prev.totalKg = Number((prev.totalKg + l.totalWeightKg).toFixed(2));
                originMap.set(l.originId, prev);
            }
            const topOrigins = Array.from(originMap.values())
                .sort((a, b) => b.availableKg - a.availableKg)
                .slice(0, 12);
            return {
                revenue: { thisMonth: totalRevenue._sum.totalAmount ?? 0 },
                activeOrders,
                pendingOrdersCount,
                totalStockKg,
                totalInventoryValueETB,
                totalLotsCount: acceptedLots.length,
                warehousesCount,
                pendingApprovals,
                recentActivity,
                topOrigins,
                orderStatusDistribution: orderCountsByStatus.map((g) => ({ status: g.status, count: g._count.id })),
                machines,
            };
        }, 'ReportsService.getDashboardKpis');
    }
    async getSalesReport(from, to) {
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
        return this.prisma.withRetry(async () => {
            const now = new Date();
            const rangeStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
            const receivables = await this.prisma.customerReceivable.findMany({
                where: { createdAt: { gte: rangeStart } },
                select: { totalAmount: true, createdAt: true },
            });
            const buckets = new Map();
            for (const r of receivables) {
                const key = `${r.createdAt.getFullYear()}-${r.createdAt.getMonth()}`;
                buckets.set(key, Number(((buckets.get(key) || 0) + Number(r.totalAmount || 0)).toFixed(2)));
            }
            const months = [];
            for (let i = 11; i >= 0; i--) {
                const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
                const key = `${start.getFullYear()}-${start.getMonth()}`;
                months.push({
                    month: start.toLocaleString('en', { month: 'short' }),
                    year: start.getFullYear(),
                    revenue: buckets.get(key) ?? 0,
                });
            }
            return months;
        }, 'ReportsService.getMonthlyRevenueTrend');
    }
    async getCoffeeSalesBreakdown(from, to) {
        const where = {
            status: { notIn: ['CANCELLED', 'REJECTED'] },
        };
        if (from || to) {
            where.createdAt = {};
            if (from)
                where.createdAt.gte = from;
            if (to)
                where.createdAt.lte = to;
        }
        const orders = await this.prisma.order.findMany({
            where,
            include: {
                order_line_items: {
                    include: {
                        coffee_origins: { select: { id: true, name: true, portalDisplayName: true } },
                        packing_materials: { select: { id: true, name: true } },
                    },
                },
            },
        });
        const byOrigin = {};
        const byCategory = {
            RAW: { name: 'Green Coffee (Raw)', volumeKg: 0, revenueETB: 0, lineCount: 0 },
            ROASTED: { name: 'Roasted Coffee', volumeKg: 0, revenueETB: 0, lineCount: 0 },
        };
        const byRoastLevel = {};
        const byProductForm = {};
        const byPackaging = {};
        const byConfig = {};
        let totalVolumeKg = 0;
        let totalSubtotalETB = 0;
        let totalOrderValueETB = 0;
        for (const order of orders) {
            totalOrderValueETB += order.totalAmount || 0;
            for (const li of order.order_line_items) {
                const kg = li.weightKg || 0;
                const rev = li.lineTotal || 0;
                totalVolumeKg += kg;
                totalSubtotalETB += rev;
                const originName = li.coffee_origins?.portalDisplayName ?? li.coffee_origins?.name ?? 'Unknown';
                if (!byOrigin[originName]) {
                    byOrigin[originName] = { name: originName, volumeKg: 0, revenueETB: 0, orderIds: new Set() };
                }
                byOrigin[originName].volumeKg += kg;
                byOrigin[originName].revenueETB += rev;
                byOrigin[originName].orderIds.add(order.id);
                const isRaw = li.productForm === 'RAW';
                const catKey = isRaw ? 'RAW' : 'ROASTED';
                byCategory[catKey].volumeKg += kg;
                byCategory[catKey].revenueETB += rev;
                byCategory[catKey].lineCount += 1;
                if (!isRaw) {
                    const roastKey = li.roastLevel || 'MEDIUM';
                    if (!byRoastLevel[roastKey])
                        byRoastLevel[roastKey] = { name: roastKey, volumeKg: 0, revenueETB: 0 };
                    byRoastLevel[roastKey].volumeKg += kg;
                    byRoastLevel[roastKey].revenueETB += rev;
                    const formKey = li.productForm || 'WHOLE_BEAN';
                    if (!byProductForm[formKey])
                        byProductForm[formKey] = { name: formKey, volumeKg: 0, revenueETB: 0 };
                    byProductForm[formKey].volumeKg += kg;
                    byProductForm[formKey].revenueETB += rev;
                    const packName = li.packing_materials?.name || 'Standard Packaging';
                    if (!byPackaging[packName])
                        byPackaging[packName] = { name: packName, volumeKg: 0, revenueETB: 0 };
                    byPackaging[packName].volumeKg += kg;
                    byPackaging[packName].revenueETB += rev;
                }
                const packLabel = isRaw ? 'Bulk Green' : (li.packing_materials?.name?.toLowerCase().includes('transparent') ? 'Transparent' : 'Branded');
                const configLabel = isRaw
                    ? `${originName} · Green (Raw)`
                    : `${originName} · ${li.roastLevel} · ${li.productForm} · ${packLabel}`;
                if (!byConfig[configLabel]) {
                    byConfig[configLabel] = {
                        label: configLabel,
                        origin: originName,
                        category: catKey,
                        volumeKg: 0,
                        revenueETB: 0,
                        avgPricePerKg: 0,
                    };
                }
                byConfig[configLabel].volumeKg += kg;
                byConfig[configLabel].revenueETB += rev;
            }
        }
        const topConfigurations = Object.values(byConfig)
            .map((c) => ({
            ...c,
            volumeKg: Number(c.volumeKg.toFixed(2)),
            revenueETB: Number(c.revenueETB.toFixed(2)),
            avgPricePerKg: c.volumeKg > 0 ? Number((c.revenueETB / c.volumeKg).toFixed(2)) : 0,
        }))
            .sort((a, b) => b.revenueETB - a.revenueETB)
            .slice(0, 12);
        return {
            summary: {
                totalOrders: orders.length,
                totalVolumeKg: Number(totalVolumeKg.toFixed(2)),
                totalSubtotalETB: Number(totalSubtotalETB.toFixed(2)),
                totalOrderValueETB: Number(totalOrderValueETB.toFixed(2)),
            },
            byOrigin: Object.values(byOrigin)
                .map((o) => ({
                name: o.name,
                volumeKg: Number(o.volumeKg.toFixed(2)),
                revenueETB: Number(o.revenueETB.toFixed(2)),
                orderCount: o.orderIds.size,
            }))
                .sort((a, b) => b.revenueETB - a.revenueETB),
            byCategory: Object.values(byCategory).map((c) => ({
                ...c,
                volumeKg: Number(c.volumeKg.toFixed(2)),
                revenueETB: Number(c.revenueETB.toFixed(2)),
            })),
            byRoastLevel: Object.values(byRoastLevel).map((r) => ({
                ...r,
                volumeKg: Number(r.volumeKg.toFixed(2)),
                revenueETB: Number(r.revenueETB.toFixed(2)),
            })),
            byProductForm: Object.values(byProductForm).map((f) => ({
                ...f,
                volumeKg: Number(f.volumeKg.toFixed(2)),
                revenueETB: Number(f.revenueETB.toFixed(2)),
            })),
            byPackaging: Object.values(byPackaging).map((p) => ({
                ...p,
                volumeKg: Number(p.volumeKg.toFixed(2)),
                revenueETB: Number(p.revenueETB.toFixed(2)),
            })),
            topConfigurations,
        };
    }
};
exports.ReportsService = ReportsService;
exports.ReportsService = ReportsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ReportsService);
//# sourceMappingURL=reports.service.js.map