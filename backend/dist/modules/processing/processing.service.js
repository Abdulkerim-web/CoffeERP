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
exports.ProcessingService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let ProcessingService = class ProcessingService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.processingBatch.findMany({
                skip, take: limit, orderBy: { createdAt: 'desc' },
                include: { inventory_lots_processing_batches_inventoryLotIdToinventory_lots: { include: { coffee_origins: true } } },
            }),
            this.prisma.processingBatch.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async create(data) {
        const count = await this.prisma.processingBatch.count();
        const batchNo = `PB-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
        return this.prisma.processingBatch.create({
            data: { batchNo, ...data },
            include: { inventory_lots_processing_batches_inventoryLotIdToinventory_lots: { include: { coffee_origins: true } } },
        });
    }
    async updateStatus(id, status, outputWeightKg) {
        const b = await this.prisma.processingBatch.findUnique({ where: { id } });
        if (!b)
            throw new common_1.NotFoundException('Processing batch not found');
        return this.prisma.processingBatch.update({
            where: { id },
            data: { status, ...(outputWeightKg && { outputWeightKg, yieldPercent: (outputWeightKg / b.inputWeightKg) * 100, completedAt: new Date() }) },
        });
    }
    async getStats() {
        const batches = await this.prisma.processingBatch.findMany();
        return {
            total: batches.length,
            inProgress: batches.filter((b) => b.status === 'IN_PROGRESS').length,
            completed: batches.filter((b) => b.status === 'COMPLETED').length,
        };
    }
    async complete(id, data) {
        const batch = await this.prisma.processingBatch.findUnique({
            where: { id },
            include: {
                inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                    include: {
                        coffee_origins: true,
                    },
                },
            },
        });
        if (!batch) {
            throw new common_1.NotFoundException('Processing batch not found');
        }
        if (batch.status === 'COMPLETED') {
            throw new common_1.BadRequestException('Batch already completed');
        }
        const outputWeightKg = parseFloat(data.outputWeightKg.toString());
        const yieldPercent = (outputWeightKg / batch.inputWeightKg) * 100;
        const expectedYield = 96;
        const minYield = 93;
        const isAbnormalLoss = yieldPercent < minYield;
        if (isAbnormalLoss) {
            console.warn(`[ABNORMAL LOSS] Processing Batch ${batch.batchNo}: ${yieldPercent.toFixed(2)}% yield is below minimum ${minYield}%`);
        }
        return this.prisma.$transaction(async (tx) => {
            const inputLot = batch.inventory_lots_processing_batches_inventoryLotIdToinventory_lots;
            const newAvailable = inputLot.availableWeightKg - batch.inputWeightKg;
            if (newAvailable < 0) {
                throw new common_1.BadRequestException(`Insufficient inventory in lot ${inputLot.lotNo}. Available: ${inputLot.availableWeightKg} kg, Required: ${batch.inputWeightKg} kg`);
            }
            await tx.inventoryLot.update({
                where: { id: inputLot.id },
                data: { availableWeightKg: newAvailable },
            });
            await tx.inventoryLedger.create({
                data: {
                    lotId: inputLot.id,
                    type: 'OUT',
                    quantity: batch.inputWeightKg,
                    balanceAfter: newAvailable,
                    reference: `Processing Batch: ${batch.batchNo}`,
                    notes: `Roasted coffee consumed in processing (${batch.method}). Origin: ${inputLot.coffee_origins.name}`,
                },
            });
            const outputLotCount = await tx.inventoryLot.count();
            const outputLotNo = `LOT-${new Date().getFullYear()}-${String(outputLotCount + 1).padStart(4, '0')}`;
            const outputLot = await tx.inventoryLot.create({
                data: {
                    lotNo: outputLotNo,
                    originId: inputLot.originId,
                    warehouseId: data.warehouseId,
                    type: 'PROCESSED',
                    roastLevel: inputLot.roastLevel,
                    grade: inputLot.grade,
                    totalWeightKg: outputWeightKg,
                    availableWeightKg: outputWeightKg,
                    moisturePercent: data.finalMoisture,
                    notes: `Processed from batch ${batch.batchNo}. Method: ${batch.method}. Input: ${inputLot.lotNo}. Yield: ${yieldPercent.toFixed(2)}%`,
                },
            });
            await tx.inventoryLedger.create({
                data: {
                    lotId: outputLot.id,
                    type: 'IN',
                    quantity: outputWeightKg,
                    balanceAfter: outputWeightKg,
                    reference: `Processing Batch: ${batch.batchNo}`,
                    notes: `Processed coffee produced via ${batch.method}. Roasted input: ${batch.inputWeightKg} kg, Yield: ${yieldPercent.toFixed(2)}%`,
                },
            });
            const updatedBatch = await tx.processingBatch.update({
                where: { id },
                data: {
                    outputWeightKg,
                    yieldPercent: parseFloat(yieldPercent.toFixed(2)),
                    status: 'COMPLETED',
                    completedAt: new Date(),
                    finalMoisture: data.finalMoisture ? parseFloat(data.finalMoisture.toString()) : undefined,
                    dryingDays: data.dryingDays ? parseInt(data.dryingDays.toString()) : undefined,
                    notes: data.notes,
                },
                include: {
                    inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                        include: {
                            coffee_origins: true,
                        },
                    },
                },
            });
            if (isAbnormalLoss) {
                const managers = await tx.user.findMany({
                    where: {
                        role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] },
                        status: 'ACTIVE',
                    },
                    select: { id: true },
                });
                const lossPct = (expectedYield - yieldPercent).toFixed(2);
                for (const manager of managers) {
                    await tx.notification.create({
                        data: {
                            userId: manager.id,
                            type: 'STOCK_ALERT',
                            title: 'Abnormal Processing Loss Detected',
                            message: `Processing batch ${batch.batchNo} (${batch.method}) yield ${yieldPercent.toFixed(2)}% is below minimum ${minYield}%. Loss: ${lossPct}%. Requires investigation.`,
                            entityType: 'processing_batch',
                            entityId: id,
                        },
                    });
                }
            }
            return {
                success: true,
                batch: updatedBatch,
                yieldPercent: parseFloat(yieldPercent.toFixed(2)),
                outputLot: {
                    id: outputLot.id,
                    lotNo: outputLot.lotNo,
                    weightKg: outputWeightKg,
                    type: 'PROCESSED',
                },
                inputLot: {
                    lotNo: inputLot.lotNo,
                    quantityUsed: batch.inputWeightKg,
                },
                isAbnormalLoss,
                expectedYield,
                message: isAbnormalLoss
                    ? 'Processing completed with abnormal loss. Manager notification sent.'
                    : 'Processing completed successfully',
            };
        });
    }
};
exports.ProcessingService = ProcessingService;
exports.ProcessingService = ProcessingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ProcessingService);
//# sourceMappingURL=processing.service.js.map