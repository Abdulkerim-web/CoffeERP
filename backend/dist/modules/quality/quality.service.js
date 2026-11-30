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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.QualityService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
let QualityService = class QualityService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async createInspection(dto, inspectorId) {
        const receiving = await this.prisma.receivingRecord.findUnique({
            where: { id: dto.receivingRecordId },
            include: {
                coffee_origins: true,
                suppliers: true,
                purchase_orders: {
                    include: { purchase_requests: { select: { originId: true, coffee_origins: true } } },
                },
                quality_inspections: true,
            },
        });
        if (!receiving)
            throw new common_1.NotFoundException('Receiving record not found.');
        if (receiving.quality_inspections) {
            throw new common_1.BadRequestException(`An inspection (${receiving.quality_inspections.inspectionNo}) already exists for this receiving record.`);
        }
        if (!['HOLDING', 'PENDING'].includes(receiving.status)) {
            throw new common_1.BadRequestException(`Receiving record is '${receiving.status}' and cannot be sent for a new inspection.`);
        }
        const originId = receiving.originId || receiving.coffee_origins?.id || receiving.purchase_orders?.purchase_requests?.originId;
        if (!originId) {
            throw new common_1.BadRequestException('Coffee origin is missing or inconsistent in the receiving record and Purchase Order. Cannot proceed without authoritative origin.');
        }
        const originExists = await this.prisma.coffeeOrigin.findUnique({ where: { id: originId } });
        if (!originExists)
            throw new common_1.BadRequestException('The receiving record references an invalid coffee origin.');
        const count = await this.prisma.qualityInspection.count();
        const inspectionNo = `QC-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
        const inspection = await this.prisma.qualityInspection.create({
            data: {
                inspectionNo,
                inspectorId,
                receivingRecordId: receiving.id,
                originId,
                sampleWeightG: dto.sampleWeightGrams ?? dto.sampleWeightG,
                primaryDefects: dto.primaryDefects,
                secondaryDefects: dto.secondaryDefects,
                moisturePercent: dto.moisturePercent,
                colorRating: dto.colorRating,
                smellRating: dto.smellRating,
                foreignMatter: dto.foreignMatter,
                inspectionDuration: dto.inspectionDuration,
                notes: dto.notes,
            },
            include: {
                coffee_origins: { select: { name: true } },
                users: { select: { name: true } },
                receiving_records: { include: { suppliers: { select: { name: true } } } },
            },
        });
        await this.notifyRoles(['GENERAL_MANAGER', 'OPERATIONS_MANAGER'], 'QC_UPDATE', 'Quality Inspection Started', `QC Officer has started inspection ${inspectionNo} for GRN ${inspection.receiving_records?.grnNo || 'N/A'}`, 'quality_inspection', inspection.id);
        return inspection;
    }
    async passInspection(id) {
        const inspection = await this.prisma.qualityInspection.findUnique({
            where: { id },
            include: {
                receiving_records: { include: { suppliers: true, purchase_orders: { select: { id: true, orderNo: true } } } },
                coffee_origins: true,
            }
        });
        if (!inspection)
            throw new common_1.NotFoundException('Inspection not found.');
        if (inspection.result !== 'PENDING')
            throw new common_1.BadRequestException('Inspection already finalized.');
        const { overallScore, grade } = this.calculateGrade(inspection);
        const updated = await this.prisma.qualityInspection.update({
            where: { id },
            data: {
                result: 'PASSED',
                overallScore,
                grade: grade,
                acceptedQuantityKg: inspection.receiving_records?.netWeightKg,
                rejectedQuantityKg: 0,
                inspectedAt: new Date(),
            },
            include: {
                receiving_records: { include: { suppliers: true } },
                coffee_origins: { select: { name: true } },
                users: { select: { name: true } },
            },
        });
        await this.prisma.receivingRecord.update({
            where: { id: inspection.receivingRecordId },
            data: { status: 'AWAITING_ACCEPTANCE' },
        });
        await this.updateSupplierQualityMetrics(inspection.receiving_records.supplierId);
        const poId = inspection.receiving_records.purchaseOrderId;
        const poNo = inspection.receiving_records.purchase_orders?.orderNo || inspection.receiving_records.grnNo;
        const entityType = poId ? 'PURCHASE_ORDER' : 'quality_inspection';
        const entityId = poId || id;
        const qty = inspection.receiving_records.netWeightKg.toLocaleString();
        const originName = inspection.coffee_origins?.name || 'coffee';
        const supplierName = inspection.receiving_records.suppliers.name;
        if (this.notificationsService) {
            await Promise.all([
                this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.STORE_KEEPER],
                    type: 'QC_UPDATE',
                    title: `QC Approved — Permanent Receiving Required (${poNo})`,
                    message: `[Stage 3: QC Approved] ${poNo} (${inspection.receiving_records.grnNo}): ${qty} kg of ${originName} from ${supplierName} passed QC (Grade: ${grade}). Please perform permanent inventory receiving.`,
                    entityType,
                    entityId,
                }),
                this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER],
                    type: 'QC_UPDATE',
                    title: `QC Inspection Passed — ${poNo}`,
                    message: `[Stage 3: QC Approved] ${poNo} (${inspection.receiving_records.grnNo}): ${qty} kg of ${originName} from ${supplierName} passed QC (Grade: ${grade}). Ready for Storekeeper permanent receiving.`,
                    entityType,
                    entityId,
                }),
                this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.INVENTORY_MANAGER],
                    type: 'QC_UPDATE',
                    title: `QC Passed for ${poNo} — Ready for Acceptance`,
                    message: `[Stage 3: QC Approved] ${poNo} (${inspection.receiving_records.grnNo}) passed QC (${qty} kg ${originName}, Grade: ${grade}). Pending Storekeeper permanent inventory acceptance.`,
                    entityType,
                    entityId,
                }),
            ]);
        }
        else {
            await this.notifyRoles(['STORE_KEEPER', 'INVENTORY_MANAGER', 'GENERAL_MANAGER', 'OPERATIONS_MANAGER'], 'QC_UPDATE', `QC Approved — Permanent Receiving Required (${poNo})`, `[Stage 3: QC Approved] ${qty} kg of ${originName} from ${supplierName} passed QC (Grade: ${grade}). GRN: ${inspection.receiving_records.grnNo}. Ready for Storekeeper final acceptance.`, entityType, entityId);
        }
        return updated;
    }
    async rejectInspection(id, notes) {
        const inspection = await this.prisma.qualityInspection.findUnique({
            where: { id },
            include: {
                receiving_records: { include: { suppliers: true, purchase_orders: { select: { id: true, orderNo: true } } } },
                coffee_origins: true,
            }
        });
        if (!inspection)
            throw new common_1.NotFoundException('Inspection not found.');
        if (inspection.result !== 'PENDING')
            throw new common_1.BadRequestException('Inspection already finalized.');
        const { overallScore } = this.calculateGrade(inspection);
        const updated = await this.prisma.$transaction(async (tx) => {
            const rejectedInspection = await tx.qualityInspection.update({
                where: { id },
                data: {
                    result: 'REJECTED',
                    notes,
                    overallScore,
                    rejectionReasons: notes,
                    acceptedQuantityKg: 0,
                    rejectedQuantityKg: inspection.receiving_records?.netWeightKg,
                    inspectedAt: new Date(),
                },
                include: {
                    receiving_records: { include: { suppliers: true } },
                    coffee_origins: { select: { name: true } },
                    users: { select: { name: true } },
                },
            });
            return rejectedInspection;
        });
        await this.prisma.receivingRecord.update({
            where: { id: inspection.receivingRecordId },
            data: { status: 'QUARANTINED' },
        });
        await this.updateSupplierQualityMetrics(inspection.receiving_records.supplierId);
        const poId = inspection.receiving_records.purchaseOrderId;
        const poNo = inspection.receiving_records.purchase_orders?.orderNo || inspection.receiving_records.grnNo;
        const entityType = poId ? 'PURCHASE_ORDER' : 'quality_inspection';
        const entityId = poId || id;
        const qty = inspection.receiving_records.netWeightKg.toLocaleString();
        const originName = inspection.coffee_origins?.name || 'coffee';
        const supplierName = inspection.receiving_records.suppliers.name;
        if (this.notificationsService) {
            await Promise.all([
                this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER],
                    type: 'STOCK_ALERT',
                    title: `QC Rejected — Shipment Quarantined (${poNo})`,
                    message: `[Stage 3: QC Rejected] ${poNo} (${inspection.receiving_records.grnNo}): ${qty} kg of ${originName} from ${supplierName} FAILED QC and is quarantined. Permanent inventory receiving is BLOCKED. Reason: ${notes}`,
                    entityType,
                    entityId,
                }),
                this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.STORE_KEEPER],
                    type: 'STOCK_ALERT',
                    title: `QC Rejected — Permanent Receiving Blocked (${poNo})`,
                    message: `[Stage 3: QC Rejected] ${poNo} (${inspection.receiving_records.grnNo}) from ${supplierName} FAILED QC (${qty} kg ${originName}). Shipment is quarantined and CANNOT enter permanent inventory. Arrange supplier return. Reason: ${notes}`,
                    entityType,
                    entityId,
                }),
            ]);
        }
        else {
            await this.notifyRoles(['STORE_KEEPER', 'INVENTORY_MANAGER', 'GENERAL_MANAGER', 'OPERATIONS_MANAGER'], 'STOCK_ALERT', `QC Rejected — Shipment Quarantined (${poNo})`, `[Stage 3: QC Rejected] ${qty} kg from ${supplierName} failed QC. GRN: ${inspection.receiving_records.grnNo}. Shipment quarantined — permanent receiving blocked. Reason: ${notes}`, entityType, entityId);
        }
        return updated;
    }
    async partialAcceptInspection(id, acceptedQuantityKg, notes) {
        const inspection = await this.prisma.qualityInspection.findUnique({
            where: { id },
            include: {
                receiving_records: { include: { suppliers: true, purchase_orders: { select: { id: true, orderNo: true } } } },
                coffee_origins: true,
            },
        });
        if (!inspection)
            throw new common_1.NotFoundException('Inspection not found.');
        if (inspection.result !== 'PENDING')
            throw new common_1.BadRequestException('Inspection already finalized.');
        const totalQty = inspection.receiving_records?.netWeightKg || 0;
        if (acceptedQuantityKg <= 0) {
            throw new common_1.BadRequestException('Accepted quantity must be greater than 0. Use reject for full rejection.');
        }
        if (acceptedQuantityKg >= totalQty) {
            throw new common_1.BadRequestException('Accepted quantity must be less than total. Use pass for full approval.');
        }
        const rejectedQuantityKg = totalQty - acceptedQuantityKg;
        const { overallScore, grade } = this.calculateGrade(inspection);
        const updated = await this.prisma.qualityInspection.update({
            where: { id },
            data: {
                result: 'PARTIAL',
                overallScore,
                grade: grade,
                acceptedQuantityKg,
                rejectedQuantityKg,
                rejectionReasons: notes,
                notes: `Partial acceptance: ${acceptedQuantityKg.toLocaleString()} kg approved, ${rejectedQuantityKg.toLocaleString()} kg rejected. ${notes}`,
                inspectedAt: new Date(),
            },
            include: {
                receiving_records: { include: { suppliers: true } },
                coffee_origins: { select: { name: true } },
                users: { select: { name: true } },
            },
        });
        await this.prisma.receivingRecord.update({
            where: { id: inspection.receivingRecordId },
            data: { status: 'AWAITING_ACCEPTANCE' },
        });
        await this.updateSupplierQualityMetrics(inspection.receiving_records.supplierId);
        const poId = inspection.receiving_records.purchaseOrderId;
        const poNo = inspection.receiving_records.purchase_orders?.orderNo || inspection.receiving_records.grnNo;
        const entityType = poId ? 'PURCHASE_ORDER' : 'quality_inspection';
        const entityId = poId || id;
        const originName = inspection.coffee_origins?.name || 'coffee';
        const supplierName = inspection.receiving_records.suppliers.name;
        if (this.notificationsService) {
            await Promise.all([
                this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.STORE_KEEPER],
                    type: 'QC_UPDATE',
                    title: `Partial QC Approved — Permanent Receiving Required (${poNo})`,
                    message: `[Stage 3: QC Partial Approval] ${poNo} (${inspection.receiving_records.grnNo}): ${acceptedQuantityKg.toLocaleString()} kg of ${originName} from ${supplierName} approved (${rejectedQuantityKg.toLocaleString()} kg rejected, Grade: ${grade}). Please perform permanent inventory receiving for approved quantity.`,
                    entityType,
                    entityId,
                }),
                this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER],
                    type: 'QC_UPDATE',
                    title: `Partial QC Approval — ${poNo}`,
                    message: `[Stage 3: QC Partial Approval] ${poNo} (${inspection.receiving_records.grnNo}): ${acceptedQuantityKg.toLocaleString()} kg approved, ${rejectedQuantityKg.toLocaleString()} kg rejected from ${supplierName} (Grade: ${grade}).`,
                    entityType,
                    entityId,
                }),
            ]);
        }
        else {
            await this.notifyRoles(['STORE_KEEPER', 'INVENTORY_MANAGER', 'GENERAL_MANAGER', 'OPERATIONS_MANAGER'], 'QC_UPDATE', `Partial QC Approved — Permanent Receiving Required (${poNo})`, `${acceptedQuantityKg.toLocaleString()} kg approved, ${rejectedQuantityKg.toLocaleString()} kg rejected from ${supplierName}. GRN: ${inspection.receiving_records.grnNo}. Grade: ${grade}. Storekeeper must confirm final acceptance.`, entityType, entityId);
        }
        return updated;
    }
    async getDashboardStats(inspectorId) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const inspectorFilter = inspectorId ? { inspectorId } : {};
        const [pendingGRNs, todayCompleted, todayPassed, todayRejected, todayPartial, weekPassed, weekRejected, weekPartial, monthTotal, monthPassed, totalInspections, recentInspections, gradeDistribution,] = await Promise.all([
            this.prisma.receivingRecord.count({
                where: { status: { in: ['HOLDING', 'PENDING'] }, quality_inspections: { is: null } },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: today }, result: { not: 'PENDING' } },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: today }, result: 'PASSED' },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: today }, result: 'REJECTED' },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: today }, result: 'PARTIAL' },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: weekAgo }, result: 'PASSED' },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: weekAgo }, result: 'REJECTED' },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: weekAgo }, result: 'PARTIAL' },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: monthAgo } },
            }),
            this.prisma.qualityInspection.count({
                where: { ...inspectorFilter, inspectedAt: { gte: monthAgo }, result: 'PASSED' },
            }),
            this.prisma.qualityInspection.count({ where: inspectorFilter }),
            this.prisma.qualityInspection.findMany({
                where: inspectorFilter,
                take: 10,
                orderBy: { createdAt: 'desc' },
                include: {
                    receiving_records: { include: { suppliers: { select: { name: true } } } },
                    coffee_origins: { select: { name: true } },
                    users: { select: { name: true } },
                },
            }),
            this.prisma.qualityInspection.groupBy({
                by: ['grade'],
                where: { ...inspectorFilter, result: { in: ['PASSED', 'PARTIAL'] }, grade: { not: null } },
                _count: { grade: true },
            }),
        ]);
        const monthPassRate = monthTotal > 0 ? Math.round((monthPassed / monthTotal) * 100) : 0;
        const weekTotal = weekPassed + weekRejected + weekPartial;
        return {
            pending: { count: pendingGRNs },
            today: { completed: todayCompleted, passed: todayPassed, rejected: todayRejected, partial: todayPartial },
            week: { total: weekTotal, passed: weekPassed, rejected: weekRejected, partial: weekPartial },
            month: { total: monthTotal, passed: monthPassed, passRate: monthPassRate },
            allTime: { total: totalInspections },
            recentInspections,
            gradeDistribution: gradeDistribution.map(g => ({ grade: g.grade, count: g._count.grade })),
        };
    }
    async getMyInspections(inspectorId, query) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 20;
        const result = query.result;
        const skip = (page - 1) * limit;
        const where = { inspectorId };
        if (result && result !== 'ALL')
            where.result = result;
        const [data, total] = await Promise.all([
            this.prisma.qualityInspection.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    receiving_records: {
                        include: {
                            suppliers: { select: { name: true, id: true } },
                            purchase_orders: { select: { orderNo: true } },
                        },
                    },
                    coffee_origins: { select: { name: true, id: true } },
                    users: { select: { name: true } },
                },
            }),
            this.prisma.qualityInspection.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getPendingGRNs() {
        return this.prisma.receivingRecord.findMany({
            where: {
                status: { in: ['HOLDING', 'PENDING'] },
                quality_inspections: { is: null },
            },
            orderBy: { createdAt: 'desc' },
            include: {
                suppliers: { select: { id: true, name: true, region: true } },
                coffee_origins: { select: { id: true, name: true, region: true, code: true } },
                purchase_orders: {
                    select: {
                        id: true,
                        orderNo: true,
                        quantityKg: true,
                        agreedPricePerKg: true,
                        purchase_requests: {
                            select: {
                                id: true,
                                requestNo: true,
                                coffee_origins: { select: { id: true, name: true, region: true, code: true } },
                                qualityRequirements: true,
                            },
                        },
                    },
                },
            },
        });
    }
    async findAllInspections(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.qualityInspection.findMany({
                skip, take: limit, orderBy: { createdAt: 'desc' },
                include: {
                    coffee_origins: { select: { name: true } },
                    users: { select: { name: true } },
                    receiving_records: {
                        include: {
                            suppliers: { select: { name: true } },
                            purchase_orders: { select: { orderNo: true } },
                        }
                    },
                },
            }),
            this.prisma.qualityInspection.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async createCupping(dto, cuppingLeadId) {
        const count = await this.prisma.cuppingSession.count();
        const sessionNo = `CUP-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
        return this.prisma.cuppingSession.create({
            data: { sessionNo, cuppingLeadId, ...dto },
            include: { coffee_origins: { select: { name: true } }, users: { select: { name: true } } },
        });
    }
    async submitCuppingScore(id, dto) {
        const session = await this.prisma.cuppingSession.findUnique({ where: { id } });
        if (!session)
            throw new common_1.NotFoundException('Cupping session not found.');
        if (session.isFinalized)
            throw new common_1.BadRequestException('Session already finalized.');
        return this.prisma.cuppingSession.update({ where: { id }, data: dto });
    }
    async finalizeCupping(id) {
        const session = await this.prisma.cuppingSession.findUnique({ where: { id } });
        if (!session)
            throw new common_1.NotFoundException('Cupping session not found.');
        if (session.isFinalized)
            throw new common_1.BadRequestException('Session already finalized.');
        const finalScore = session.fragranceAroma + session.flavor + session.aftertaste +
            session.acidity + session.body + session.balance +
            session.uniformity + session.cleanCup + session.sweetness +
            session.overall - session.defectsPenalty + 36;
        let grade = 'BELOW_GRADE';
        if (finalScore >= 80)
            grade = 'SPECIALTY';
        else if (finalScore >= 75)
            grade = 'PREMIUM';
        else if (finalScore >= 70)
            grade = 'GRADE_1';
        else if (finalScore >= 65)
            grade = 'GRADE_2';
        else if (finalScore >= 60)
            grade = 'GRADE_3';
        return this.prisma.cuppingSession.update({
            where: { id },
            data: { finalScore, grade: grade, isFinalized: true },
        });
    }
    async findAllCuppings(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.cuppingSession.findMany({
                skip, take: limit, orderBy: { createdAt: 'desc' },
                include: { coffee_origins: { select: { name: true } }, users: { select: { name: true } } },
            }),
            this.prisma.cuppingSession.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    calculateGrade(inspection) {
        const defectScore = inspection.primaryDefects * 5 + inspection.secondaryDefects * 2;
        const qualityScore = (inspection.colorRating + inspection.smellRating) / 2;
        const overallScore = Math.max(0, 100 - defectScore + (qualityScore * 5));
        let grade = 'GRADE_3';
        if (defectScore === 0 && qualityScore >= 4.5)
            grade = 'SPECIALTY';
        else if (defectScore <= 5 && qualityScore >= 4)
            grade = 'PREMIUM';
        else if (defectScore <= 10)
            grade = 'GRADE_1';
        else if (defectScore <= 20)
            grade = 'GRADE_2';
        return { overallScore, grade };
    }
    async updateSupplierQualityMetrics(supplierId) {
        try {
            const inspections = await this.prisma.qualityInspection.findMany({
                where: {
                    result: { not: 'PENDING' },
                    receiving_records: { supplierId },
                },
                select: { result: true },
            });
            if (inspections.length === 0)
                return;
            const total = inspections.length;
            const passed = inspections.filter(i => i.result === 'PASSED').length;
            const partial = inspections.filter(i => i.result === 'PARTIAL').length;
            const qualityPassPct = ((passed + partial * 0.5) / total) * 100;
            await this.prisma.supplier.update({
                where: { id: supplierId },
                data: {
                    qualityPassPct: Math.round(qualityPassPct * 10) / 10,
                    totalDeliveries: total,
                },
            });
        }
        catch {
        }
    }
    async notifyRoles(roles, type, title, message, entityType, entityId) {
        try {
            const users = await this.prisma.user.findMany({
                where: { role: { in: roles }, status: 'ACTIVE' },
                select: { id: true },
            });
            for (const user of users) {
                await this.prisma.notification.create({
                    data: { userId: user.id, type: type, title, message, entityType, entityId },
                });
            }
        }
        catch {
        }
    }
};
exports.QualityService = QualityService;
exports.QualityService = QualityService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], QualityService);
//# sourceMappingURL=quality.service.js.map