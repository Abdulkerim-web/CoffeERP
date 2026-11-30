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
exports.SupplierEvaluationsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let SupplierEvaluationsService = class SupplierEvaluationsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async createEvaluation(dto, evaluatedById) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { id: dto.supplierId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException(`Supplier '${dto.supplierId}' not found`);
        }
        if (!dto.purchaseOrderId && !dto.receivingRecordId) {
            throw new common_1.BadRequestException('Either purchaseOrderId or receivingRecordId must be provided');
        }
        if (dto.purchaseOrderId || dto.receivingRecordId) {
            const existing = await this.prisma.supplierEvaluation.findFirst({
                where: {
                    purchaseOrderId: dto.purchaseOrderId || null,
                    receivingRecordId: dto.receivingRecordId || null,
                },
            });
            if (existing) {
                throw new common_1.ConflictException('This transaction has already been evaluated');
            }
        }
        if (dto.purchaseOrderId) {
            const po = await this.prisma.purchaseOrder.findUnique({
                where: { id: dto.purchaseOrderId },
            });
            if (!po) {
                throw new common_1.NotFoundException('Purchase order not found');
            }
            if (po.status !== 'COMPLETED' && po.status !== 'RECEIVED') {
                throw new common_1.BadRequestException('Cannot evaluate incomplete transaction');
            }
        }
        if (dto.receivingRecordId) {
            const receiving = await this.prisma.receivingRecord.findUnique({
                where: { id: dto.receivingRecordId },
            });
            if (!receiving) {
                throw new common_1.NotFoundException('Receiving record not found');
            }
            if (receiving.status === 'REJECTED') {
                throw new common_1.BadRequestException('Cannot evaluate rejected delivery');
            }
        }
        const overallRating = (dto.beanQualityRating + dto.serviceRating + dto.timelinessRating) / 3;
        const evaluation = await this.prisma.supplierEvaluation.create({
            data: {
                supplierId: dto.supplierId,
                evaluatedById,
                purchaseOrderId: dto.purchaseOrderId,
                receivingRecordId: dto.receivingRecordId,
                beanQualityRating: dto.beanQualityRating,
                serviceRating: dto.serviceRating,
                timelinessRating: dto.timelinessRating,
                overallRating,
                comments: dto.comments,
            },
            include: {
                supplier: true,
                evaluator: { select: { id: true, name: true, email: true } },
                purchase_order: true,
                receiving_record: true,
            },
        });
        await this.recalculateSupplierRatings(dto.supplierId);
        return evaluation;
    }
    async recalculateSupplierRatings(supplierId) {
        const evaluations = await this.prisma.supplierEvaluation.findMany({
            where: { supplierId },
        });
        if (evaluations.length === 0) {
            await this.prisma.supplier.update({
                where: { id: supplierId },
                data: {
                    avgBeanQuality: 0,
                    avgService: 0,
                    avgTimeliness: 0,
                    rating: 0,
                    totalEvaluations: 0,
                },
            });
            return;
        }
        const avgBeanQuality = evaluations.reduce((sum, e) => sum + e.beanQualityRating, 0) / evaluations.length;
        const avgService = evaluations.reduce((sum, e) => sum + e.serviceRating, 0) / evaluations.length;
        const avgTimeliness = evaluations.reduce((sum, e) => sum + e.timelinessRating, 0) / evaluations.length;
        const overallRating = (avgBeanQuality + avgService + avgTimeliness) / 3;
        await this.prisma.supplier.update({
            where: { id: supplierId },
            data: {
                avgBeanQuality: Math.round(avgBeanQuality * 100) / 100,
                avgService: Math.round(avgService * 100) / 100,
                avgTimeliness: Math.round(avgTimeliness * 100) / 100,
                rating: Math.round(overallRating * 100) / 100,
                totalEvaluations: evaluations.length,
            },
        });
    }
    async getSupplierEvaluations(supplierId) {
        return this.prisma.supplierEvaluation.findMany({
            where: { supplierId },
            include: {
                evaluator: { select: { id: true, name: true, email: true } },
                purchase_order: { select: { id: true, orderNo: true, createdAt: true } },
                receiving_record: { select: { id: true, grnNo: true, receivedDate: true } },
            },
            orderBy: { evaluatedAt: 'desc' },
        });
    }
    async getEvaluationById(id) {
        const evaluation = await this.prisma.supplierEvaluation.findUnique({
            where: { id },
            include: {
                supplier: true,
                evaluator: { select: { id: true, name: true, email: true } },
                purchase_order: true,
                receiving_record: true,
            },
        });
        if (!evaluation) {
            throw new common_1.NotFoundException(`Evaluation '${id}' not found`);
        }
        return evaluation;
    }
    async getEvaluatableTransactions(supplierId) {
        const orders = await this.prisma.purchaseOrder.findMany({
            where: {
                supplierId,
                OR: [{ status: 'COMPLETED' }, { status: 'RECEIVED' }],
                evaluations: { none: {} },
            },
            include: {
                receiving_records: true,
            },
        });
        const receivings = await this.prisma.receivingRecord.findMany({
            where: {
                supplierId,
                NOT: { status: 'REJECTED' },
                evaluations: { none: {} },
            },
            include: {
                purchase_orders: true,
                quality_inspections: true,
            },
        });
        return {
            orders,
            receivings,
        };
    }
};
exports.SupplierEvaluationsService = SupplierEvaluationsService;
exports.SupplierEvaluationsService = SupplierEvaluationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SupplierEvaluationsService);
//# sourceMappingURL=supplier-evaluations.service.js.map