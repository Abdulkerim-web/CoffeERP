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
exports.YieldLossService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let YieldLossService = class YieldLossService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getSummary() {
        const [roasting, packaging] = await Promise.all([
            this.prisma.roastingJob.findMany({
                where: { status: 'COMPLETED' },
                select: { jobNo: true, roastLevel: true, targetWeightKg: true, createdAt: true,
                    coffee_origins: { select: { name: true } }, inventory_lots: { select: { lotNo: true } } },
                orderBy: { createdAt: 'desc' },
                take: 50,
            }),
            this.prisma.packingJob.findMany({
                where: { status: { not: 'CANCELLED' } },
                select: { jobNo: true, quantity: true, totalWeightKg: true, status: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
                take: 50,
            }),
        ]);
        const processing = [];
        const procCompleted = 0;
        const procTotalIn = 0;
        const procTotalOut = 0;
        const procLossKg = 0;
        const procAvgYield = 0;
        const roastCompleted = roasting.length;
        const roastAvgYield = 85;
        const roastTotalIn = roasting.reduce((s, r) => s + r.targetWeightKg, 0);
        const roastLossKg = roastTotalIn * ((100 - roastAvgYield) / 100);
        const packCompleted = packaging.filter((p) => p.quantity).length;
        const packPlanned = packaging.reduce((s, p) => s + p.quantity, 0);
        const packActual = packaging.reduce((s, p) => s + (p.quantity ?? 0), 0);
        const packYield = packPlanned > 0 ? (packActual / packPlanned) * 100 : 0;
        const packLossUnits = packPlanned - packActual;
        const byMethod = {};
        const byRoastLevel = {};
        for (const r of roasting) {
            if (!byRoastLevel[r.roastLevel])
                byRoastLevel[r.roastLevel] = { count: 0, avgYield: 85 };
            byRoastLevel[r.roastLevel].count++;
        }
        return {
            summary: {
                roasting: { jobs: roastCompleted, totalInputKg: roastTotalIn, avgYieldPct: roastAvgYield, estimatedLossKg: roastLossKg },
                packaging: { jobs: packaging.length, plannedUnits: packPlanned, actualUnits: packActual, lossUnits: packLossUnits, yieldPct: packYield },
                overall: {
                    totalProductionLossKg: roastLossKg,
                    lossValueEstETB: roastLossKg * 450,
                },
            },
            byMethod,
            byRoastLevel,
            recentRoastingJobs: roasting.slice(0, 10),
        };
    }
    async getTrend() {
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        const [roastJobs] = await Promise.all([
            this.prisma.roastingJob.findMany({
                where: { status: 'COMPLETED', createdAt: { gte: sixMonthsAgo } },
                select: { createdAt: true, targetWeightKg: true },
            }),
        ]);
        const monthMap = {};
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const procBatches = [];
        for (const r of roastJobs) {
            const key = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth() + 1).padStart(2, '0')}`;
            if (!monthMap[key])
                monthMap[key] = { month: months[r.createdAt.getMonth()], roastYield: [], lossKg: 0 };
            monthMap[key].roastYield.push(85);
        }
        const trend = Object.entries(monthMap).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => ({
            month: v.month,
            roastingYield: v.roastYield.length ? v.roastYield.reduce((a, b) => a + b, 0) / v.roastYield.length : null,
            lossKg: v.lossKg,
        }));
        return trend;
    }
};
exports.YieldLossService = YieldLossService;
exports.YieldLossService = YieldLossService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], YieldLossService);
//# sourceMappingURL=yield-loss.service.js.map