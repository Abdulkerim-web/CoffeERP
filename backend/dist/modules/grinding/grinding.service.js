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
exports.GrindingService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let GrindingService = class GrindingService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getStats() {
        const [totalJobs, scheduledJobs, inProgressJobs, completedJobs, cancelledJobs, completedAggregates, roastedLotsSummary, groundLotsSummary,] = await Promise.all([
            this.prisma.grindingJob.count(),
            this.prisma.grindingJob.count({ where: { status: 'SCHEDULED' } }),
            this.prisma.grindingJob.count({ where: { status: 'IN_PROGRESS' } }),
            this.prisma.grindingJob.count({ where: { status: 'COMPLETED' } }),
            this.prisma.grindingJob.count({ where: { status: 'CANCELLED' } }),
            this.prisma.grindingJob.aggregate({
                where: { status: 'COMPLETED' },
                _sum: {
                    actualInputKg: true,
                    actualOutputKg: true,
                    lossKg: true,
                },
                _avg: {
                    yieldPercent: true,
                    lossPercent: true,
                },
            }),
            this.prisma.inventoryLot.aggregate({
                where: { type: 'ROASTED', isActive: true },
                _sum: { availableWeightKg: true, totalWeightKg: true, reservedWeightKg: true },
                _count: { id: true },
            }),
            this.prisma.inventoryLot.aggregate({
                where: { type: 'GROUND', isActive: true },
                _sum: { availableWeightKg: true, totalWeightKg: true },
                _count: { id: true },
            }),
        ]);
        const totalRoastedBeansUsedKg = Number((completedAggregates._sum.actualInputKg || 0).toFixed(2));
        const totalGroundCoffeeProducedKg = Number((completedAggregates._sum.actualOutputKg || 0).toFixed(2));
        const totalGrindingLossKg = Number((completedAggregates._sum.lossKg || 0).toFixed(2));
        const avgGrindingYieldPercent = Number((completedAggregates._avg.yieldPercent || 0).toFixed(2));
        const avgGrindingLossPercent = Number((completedAggregates._avg.lossPercent || 0).toFixed(2));
        return {
            totalJobs,
            scheduledJobs,
            inProgressJobs,
            completedJobs,
            cancelledJobs,
            totalRoastedBeansUsedKg,
            totalGroundCoffeeProducedKg,
            totalGrindingLossKg,
            avgGrindingYieldPercent,
            avgGrindingLossPercent,
            roastedStock: {
                activeLots: roastedLotsSummary._count.id || 0,
                availableKg: Number((roastedLotsSummary._sum.availableWeightKg || 0).toFixed(2)),
                reservedKg: Number((roastedLotsSummary._sum.reservedWeightKg || 0).toFixed(2)),
                totalKg: Number((roastedLotsSummary._sum.totalWeightKg || 0).toFixed(2)),
            },
            groundStock: {
                activeLots: groundLotsSummary._count.id || 0,
                availableKg: Number((groundLotsSummary._sum.availableWeightKg || 0).toFixed(2)),
                totalKg: Number((groundLotsSummary._sum.totalWeightKg || 0).toFixed(2)),
            },
        };
    }
    async getEligibleRoastedLots(originId, roastLevel) {
        const where = {
            type: 'ROASTED',
            isActive: true,
            availableWeightKg: { gt: 0 },
            custodyStatus: 'ACCEPTED_BY_STOREKEEPER',
        };
        if (originId) {
            where.originId = originId;
        }
        if (roastLevel) {
            where.roastLevel = roastLevel;
        }
        return this.prisma.inventoryLot.findMany({
            where,
            orderBy: { createdAt: 'asc' },
            include: {
                coffee_origins: true,
                warehouses: true,
                roasting_batch_output: {
                    select: {
                        id: true,
                        batchNo: true,
                        greenInputKg: true,
                        roastedOutputKg: true,
                        yieldPercent: true,
                        roastLevel: true,
                        completedAt: true,
                        roasting_jobs: {
                            select: {
                                id: true,
                                jobNo: true,
                            },
                        },
                    },
                },
            },
        });
    }
    async findAll(query) {
        const { page = 1, limit = 20, search } = query;
        const skip = (page - 1) * limit;
        const where = {};
        if (query.status)
            where.status = query.status;
        if (query.originId)
            where.originId = query.originId;
        if (query.roastLevel)
            where.roastLevel = query.roastLevel;
        if (query.grindSize)
            where.grindSize = query.grindSize;
        if (search) {
            where.OR = [
                { jobNo: { contains: search, mode: 'insensitive' } },
                { grindSize: { contains: search, mode: 'insensitive' } },
                { coffee_origins: { name: { contains: search, mode: 'insensitive' } } },
            ];
        }
        const [data, total] = await Promise.all([
            this.prisma.grindingJob.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    coffee_origins: true,
                    machines: { select: { id: true, name: true, model: true, type: true, status: true } },
                    users: { select: { id: true, name: true, email: true } },
                    grinding_job_lots: {
                        include: {
                            inventory_lots: {
                                select: {
                                    id: true,
                                    lotNo: true,
                                    roastLevel: true,
                                    grade: true,
                                    totalWeightKg: true,
                                    availableWeightKg: true,
                                    reservedWeightKg: true,
                                    warehouses: { select: { name: true, code: true } },
                                },
                            },
                        },
                        orderBy: { sequence: 'asc' },
                    },
                    output_lot: {
                        select: {
                            id: true,
                            lotNo: true,
                            type: true,
                            roastLevel: true,
                            totalWeightKg: true,
                            availableWeightKg: true,
                            warehouses: { select: { name: true, code: true } },
                        },
                    },
                },
            }),
            this.prisma.grindingJob.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findOne(id) {
        const job = await this.prisma.grindingJob.findUnique({
            where: { id },
            include: {
                coffee_origins: true,
                machines: true,
                users: { select: { id: true, name: true, email: true } },
                grinding_job_lots: {
                    include: {
                        inventory_lots: {
                            include: {
                                coffee_origins: true,
                                warehouses: true,
                                roasting_batch_output: {
                                    include: {
                                        roasting_jobs: {
                                            include: {
                                                roasting_job_lots: {
                                                    include: {
                                                        inventory_lots: {
                                                            include: {
                                                                receiving_records: {
                                                                    include: {
                                                                        suppliers: { select: { id: true, name: true, supplierId: true } },
                                                                        purchase_orders: { select: { id: true, orderNo: true } },
                                                                    },
                                                                },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    orderBy: { sequence: 'asc' },
                },
                output_lot: {
                    include: {
                        coffee_origins: true,
                        warehouses: true,
                        inventory_ledger: {
                            orderBy: { createdAt: 'desc' },
                        },
                    },
                },
            },
        });
        if (!job)
            throw new common_1.NotFoundException('Grinding job not found');
        return job;
    }
    async getTraceability(id) {
        const job = await this.findOne(id);
        const sourceLotsTraceability = job.grinding_job_lots.map((gjl) => {
            const rLot = gjl.inventory_lots;
            const rBatch = rLot.roasting_batch_output;
            const rJob = rBatch?.roasting_jobs;
            const greenLots = rJob?.roasting_job_lots?.map((rjl) => {
                const gLot = rjl.inventory_lots;
                const rec = gLot.receiving_records;
                return {
                    greenLotId: gLot.id,
                    greenLotNo: gLot.lotNo,
                    allocatedToRoastKg: rjl.quantityKg,
                    grade: gLot.grade,
                    supplier: rec?.suppliers ? { id: rec.suppliers.id, name: rec.suppliers.name, supplierId: rec.suppliers.supplierId } : null,
                    purchaseOrderNo: rec?.purchase_orders?.orderNo || null,
                    receivingRecordId: rec?.id || null,
                    grnNumber: rec?.grnNumber || null,
                    qcStatus: rec?.status || null,
                };
            }) || [];
            return {
                grindingJobLotId: gjl.id,
                allocatedToGrindKg: gjl.allocatedKg,
                consumedInGrindKg: gjl.consumedKg,
                roastedLot: {
                    id: rLot.id,
                    lotNo: rLot.lotNo,
                    origin: rLot.coffee_origins.name,
                    originCode: rLot.coffee_origins.code,
                    roastLevel: rLot.roastLevel,
                    totalWeightKg: rLot.totalWeightKg,
                    warehouse: rLot.warehouses.name,
                },
                roastingBatch: rBatch ? {
                    id: rBatch.id,
                    batchNo: rBatch.batchNo,
                    greenInputKg: rBatch.greenInputKg,
                    roastedOutputKg: rBatch.roastedOutputKg,
                    yieldPercent: rBatch.yieldPercent,
                    completedAt: rBatch.completedAt,
                } : null,
                greenLots,
            };
        });
        return {
            grindingJob: {
                id: job.id,
                jobNo: job.jobNo,
                status: job.status,
                origin: job.coffee_origins.name,
                roastLevel: job.roastLevel,
                grindSize: job.grindSize,
                machine: job.machines ? `${job.machines.name} (${job.machines.model || 'Standard'})` : null,
                operator: job.users?.name || null,
                plannedInputKg: job.plannedInputKg,
                actualInputKg: job.actualInputKg,
                actualOutputKg: job.actualOutputKg,
                lossKg: job.lossKg,
                yieldPercent: job.yieldPercent,
                lossPercent: job.lossPercent,
                completedAt: job.completedAt,
            },
            groundOutputLot: job.output_lot ? {
                id: job.output_lot.id,
                lotNo: job.output_lot.lotNo,
                type: job.output_lot.type,
                totalWeightKg: job.output_lot.totalWeightKg,
                availableWeightKg: job.output_lot.availableWeightKg,
                warehouse: job.output_lot.warehouses.name,
            } : null,
            sourceRoastedLotsCount: sourceLotsTraceability.length,
            sourceLotsTraceability,
        };
    }
    async create(dto, userId) {
        const plannedInputKg = Number(dto.plannedInputKg);
        if (!Number.isFinite(plannedInputKg) || plannedInputKg <= 0) {
            throw new common_1.BadRequestException('Planned input weight must be a positive number.');
        }
        if (!dto.lots || dto.lots.length === 0) {
            throw new common_1.BadRequestException('At least one roasted coffee inventory lot must be allocated for grinding.');
        }
        const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: dto.originId } });
        if (!origin)
            throw new common_1.BadRequestException(`Coffee origin ID "${dto.originId}" not found.`);
        if (dto.machineId) {
            const machine = await this.prisma.machine.findUnique({ where: { id: dto.machineId } });
            if (!machine)
                throw new common_1.BadRequestException(`Machine ID "${dto.machineId}" not found.`);
        }
        const lotIds = dto.lots.map((l) => l.lotId);
        const sourceLots = await this.prisma.inventoryLot.findMany({
            where: { id: { in: lotIds } },
            include: { coffee_origins: true },
        });
        if (sourceLots.length !== lotIds.length) {
            throw new common_1.BadRequestException('One or more selected roasted coffee inventory lots could not be found.');
        }
        const lotMap = new Map(sourceLots.map((l) => [l.id, l]));
        let totalAllocatedKg = 0;
        for (const alloc of dto.lots) {
            const lot = lotMap.get(alloc.lotId);
            if (!lot)
                throw new common_1.BadRequestException(`Lot ${alloc.lotId} not found.`);
            const allocQty = Number(alloc.quantityKg);
            if (!Number.isFinite(allocQty) || allocQty <= 0) {
                throw new common_1.BadRequestException(`Allocation quantity for lot ${lot.lotNo} must be a positive number.`);
            }
            if (lot.type !== 'ROASTED') {
                throw new common_1.BadRequestException(`Lot ${lot.lotNo} has type "${lot.type}". Only ROASTED whole bean inventory lots can be used for grinding.`);
            }
            if (lot.custodyStatus && lot.custodyStatus !== 'ACCEPTED_BY_STOREKEEPER') {
                throw new common_1.BadRequestException(`Lot ${lot.lotNo} is in custody status "${lot.custodyStatus}" and cannot be ground until Storekeeper accepts receipt.`);
            }
            if (!lot.isActive) {
                throw new common_1.BadRequestException(`Lot ${lot.lotNo} is inactive and cannot be allocated for production.`);
            }
            if (lot.originId !== dto.originId) {
                throw new common_1.BadRequestException(`Origin mismatch: Grinding batches cannot mix different coffee origins. Lot ${lot.lotNo} has origin "${lot.coffee_origins.name}" while this job requires "${origin.name}".`);
            }
            if (lot.roastLevel !== dto.roastLevel) {
                throw new common_1.BadRequestException(`Roast level mismatch: Grinding batches cannot mix different roast levels. Lot ${lot.lotNo} is "${lot.roastLevel}" while this job is specified as "${dto.roastLevel}".`);
            }
            if (allocQty > lot.availableWeightKg) {
                throw new common_1.BadRequestException(`Allocation of ${allocQty} kg exceeds available stock (${lot.availableWeightKg} kg) for lot ${lot.lotNo}.`);
            }
            totalAllocatedKg += allocQty;
        }
        if (Math.abs(totalAllocatedKg - plannedInputKg) > 0.05 && totalAllocatedKg < plannedInputKg) {
            throw new common_1.BadRequestException(`Total allocated roasted coffee (${totalAllocatedKg} kg) is less than the planned input weight (${plannedInputKg} kg). Please allocate sufficient stock.`);
        }
        return this.prisma.$transaction(async (tx) => {
            for (const alloc of dto.lots) {
                const lot = lotMap.get(alloc.lotId);
                const res = await tx.inventoryLot.updateMany({
                    where: {
                        id: lot.id,
                        availableWeightKg: { gte: alloc.quantityKg },
                    },
                    data: {
                        availableWeightKg: { decrement: alloc.quantityKg },
                        reservedWeightKg: { increment: alloc.quantityKg },
                    },
                });
                if (res.count === 0) {
                    const fresh = await tx.inventoryLot.findUnique({
                        where: { id: lot.id },
                        select: { lotNo: true, availableWeightKg: true },
                    });
                    throw new common_1.BadRequestException(`Concurrent reservation conflict on lot ${fresh?.lotNo || lot.id}. Available: ${fresh?.availableWeightKg || 0} kg, requested: ${alloc.quantityKg} kg.`);
                }
            }
            const jobCount = await tx.grindingJob.count();
            const jobNo = `GRD-JOB-${new Date().getFullYear()}-${String(jobCount + 1).padStart(4, '0')}`;
            const job = await tx.grindingJob.create({
                data: {
                    jobNo,
                    originId: dto.originId,
                    roastLevel: dto.roastLevel,
                    grindSize: dto.grindSize || 'DRIP_FILTER',
                    machineId: dto.machineId || null,
                    assignedOperatorId: dto.assignedOperatorId || userId || null,
                    plannedInputKg,
                    scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : new Date(),
                    status: 'SCHEDULED',
                    notes: dto.notes || null,
                },
            });
            for (let i = 0; i < dto.lots.length; i++) {
                const alloc = dto.lots[i];
                await tx.grindingJobLot.create({
                    data: {
                        grindingJobId: job.id,
                        inventoryLotId: alloc.lotId,
                        allocatedKg: alloc.quantityKg,
                        sequence: i + 1,
                    },
                });
            }
            return job;
        });
    }
    async startJob(id, dto, userId) {
        const job = await this.prisma.grindingJob.findUnique({ where: { id } });
        if (!job)
            throw new common_1.NotFoundException('Grinding job not found');
        if (job.status !== 'SCHEDULED' && job.status !== 'IN_PROGRESS') {
            throw new common_1.BadRequestException(`Cannot start grinding job in status "${job.status}".`);
        }
        if (dto?.machineId) {
            const machine = await this.prisma.machine.findUnique({ where: { id: dto.machineId } });
            if (!machine)
                throw new common_1.BadRequestException(`Machine ID "${dto.machineId}" not found.`);
        }
        return this.prisma.grindingJob.update({
            where: { id },
            data: {
                status: 'IN_PROGRESS',
                startedAt: job.startedAt || new Date(),
                machineId: dto?.machineId || job.machineId,
                grindSize: dto?.grindSize || job.grindSize,
                assignedOperatorId: dto?.assignedOperatorId || job.assignedOperatorId || userId || null,
                notes: dto?.notes ? (job.notes ? `${job.notes}\n${dto.notes}` : dto.notes) : job.notes,
            },
            include: {
                coffee_origins: true,
                machines: true,
                users: { select: { id: true, name: true, email: true } },
            },
        });
    }
    async completeJob(id, dto) {
        const job = await this.prisma.grindingJob.findUnique({
            where: { id },
            include: {
                coffee_origins: true,
                grinding_job_lots: {
                    include: {
                        inventory_lots: {
                            include: {
                                coffee_origins: true,
                            },
                        },
                    },
                    orderBy: { sequence: 'asc' },
                },
            },
        });
        if (!job)
            throw new common_1.NotFoundException('Grinding job not found');
        if (job.status === 'COMPLETED')
            throw new common_1.BadRequestException('Grinding job is already completed.');
        if (job.status === 'CANCELLED')
            throw new common_1.BadRequestException('Cannot complete a cancelled grinding job.');
        const actualInputKg = dto.actualInputKg ? Number(dto.actualInputKg) : job.plannedInputKg;
        if (!Number.isFinite(actualInputKg) || actualInputKg <= 0) {
            throw new common_1.BadRequestException('Actual roasted coffee input weight must be a positive number.');
        }
        const actualOutputKg = Number(dto.actualOutputKg);
        if (!Number.isFinite(actualOutputKg) || actualOutputKg <= 0) {
            throw new common_1.BadRequestException('Actual ground coffee output weight must be a positive number.');
        }
        if (actualOutputKg > actualInputKg) {
            throw new common_1.BadRequestException(`Ground coffee output weight (${actualOutputKg} kg) cannot exceed roasted whole bean input weight (${actualInputKg} kg). Grinding operations inherently experience retention, fines loss, and chaff separation.`);
        }
        const lossKg = Number((actualInputKg - actualOutputKg).toFixed(2));
        const yieldPercent = Number(((actualOutputKg / actualInputKg) * 100).toFixed(2));
        const lossPercent = Number(((lossKg / actualInputKg) * 100).toFixed(2));
        let targetWarehouseId = dto.warehouseId;
        if (!targetWarehouseId) {
            const groundWh = await this.prisma.warehouse.findFirst({
                where: {
                    OR: [
                        { code: 'WH-GROUND' },
                        { type: 'GROUND_COFFEE' },
                    ],
                },
            });
            targetWarehouseId = groundWh?.id;
        }
        if (!targetWarehouseId) {
            const anyWh = await this.prisma.warehouse.findFirst();
            targetWarehouseId = anyWh?.id;
        }
        if (!targetWarehouseId) {
            throw new common_1.BadRequestException('No suitable warehouse found for ground coffee output registration.');
        }
        return this.prisma.$transaction(async (tx) => {
            const statusUpdate = await tx.grindingJob.updateMany({
                where: {
                    id,
                    status: { not: 'COMPLETED' },
                },
                data: {
                    status: 'COMPLETED',
                    completedAt: new Date(),
                    actualInputKg,
                    actualOutputKg,
                    lossKg,
                    yieldPercent,
                    lossPercent,
                    notes: dto.notes ? (job.notes ? `${job.notes}\n${dto.notes}` : dto.notes) : job.notes,
                },
            });
            if (statusUpdate.count === 0) {
                throw new common_1.BadRequestException(`Grinding job ${job.jobNo} has already been completed by another request.`);
            }
            const jobLots = job.grinding_job_lots;
            if (!jobLots || jobLots.length === 0) {
                throw new common_1.BadRequestException('No inventory lots assigned to this grinding job.');
            }
            let remainingToDeduct = actualInputKg;
            const deductionDetails = [];
            for (const jobLot of jobLots) {
                if (remainingToDeduct <= 0)
                    break;
                const lot = jobLot.inventory_lots;
                const deductQty = Math.min(remainingToDeduct, jobLot.allocatedKg, lot.reservedWeightKg);
                if (deductQty > 0) {
                    const updateResult = await tx.inventoryLot.updateMany({
                        where: {
                            id: lot.id,
                            totalWeightKg: { gte: deductQty },
                            reservedWeightKg: { gte: deductQty },
                        },
                        data: {
                            totalWeightKg: { decrement: deductQty },
                            reservedWeightKg: { decrement: deductQty },
                        },
                    });
                    if (updateResult.count === 0) {
                        const currentLot = await tx.inventoryLot.findUnique({
                            where: { id: lot.id },
                            select: { lotNo: true, totalWeightKg: true, reservedWeightKg: true },
                        });
                        throw new common_1.BadRequestException(`Insufficient inventory in lot ${currentLot?.lotNo || lot.id}. Required: ${deductQty} kg, Physical: ${currentLot?.totalWeightKg || 0} kg, Reserved: ${currentLot?.reservedWeightKg || 0} kg.`);
                    }
                    await tx.grindingJobLot.update({
                        where: { id: jobLot.id },
                        data: { consumedKg: deductQty },
                    });
                    const updatedLot = await tx.inventoryLot.findUnique({
                        where: { id: lot.id },
                        select: { totalWeightKg: true },
                    });
                    await tx.inventoryLedger.create({
                        data: {
                            lotId: lot.id,
                            type: 'OUT',
                            quantity: deductQty,
                            balanceAfter: updatedLot.totalWeightKg,
                            reference: `Grinding Job: ${job.jobNo}`,
                            notes: `Roasted beans ground into ${job.grindSize || 'DRIP_FILTER'}. Origin: ${lot.coffee_origins.name}, Roast: ${job.roastLevel}, Loss: ${lossKg} kg (${lossPercent}%)`,
                        },
                    });
                    deductionDetails.push({
                        lotNo: lot.lotNo,
                        lotId: lot.id,
                        quantityKg: deductQty,
                        origin: lot.coffee_origins.name,
                    });
                    remainingToDeduct -= deductQty;
                }
            }
            if (remainingToDeduct > 0.05) {
                throw new common_1.BadRequestException(`Insufficient reserved roasted coffee inventory. Still need ${remainingToDeduct.toFixed(2)} kg. Verify job allocation.`);
            }
            const outputLotCount = await tx.inventoryLot.count();
            const outputLotNo = `GRD-${new Date().getFullYear()}-${String(outputLotCount + 1).padStart(4, '0')}`;
            const outputLot = await tx.inventoryLot.create({
                data: {
                    lotNo: outputLotNo,
                    originId: job.originId,
                    warehouseId: targetWarehouseId,
                    type: 'GROUND',
                    roastLevel: job.roastLevel,
                    totalWeightKg: actualOutputKg,
                    availableWeightKg: actualOutputKg,
                    reservedWeightKg: 0,
                    isActive: true,
                    notes: `Ground coffee (${job.grindSize || 'DRIP_FILTER'}) produced from grinding job ${job.jobNo}. Input: ${actualInputKg} kg, Output: ${actualOutputKg} kg, Yield: ${yieldPercent}%, Loss: ${lossKg} kg (${lossPercent}%). Source roasted lots: ${deductionDetails.map((d) => d.lotNo).join(', ')}`,
                },
            });
            await tx.inventoryLedger.create({
                data: {
                    lotId: outputLot.id,
                    type: 'IN',
                    quantity: actualOutputKg,
                    balanceAfter: actualOutputKg,
                    reference: `Grinding Job: ${job.jobNo}`,
                    notes: `Ground coffee registered in warehouse. Grind size: ${job.grindSize || 'DRIP_FILTER'}`,
                },
            });
            await tx.grindingJob.update({
                where: { id },
                data: { outputLotId: outputLot.id },
            });
            return {
                jobId: job.id,
                jobNo: job.jobNo,
                status: 'COMPLETED',
                grindSize: job.grindSize || 'DRIP_FILTER',
                actualInputKg,
                actualOutputKg,
                lossKg,
                yieldPercent,
                lossPercent,
                outputLot: {
                    id: outputLot.id,
                    lotNo: outputLot.lotNo,
                    totalWeightKg: outputLot.totalWeightKg,
                    type: outputLot.type,
                    warehouseId: outputLot.warehouseId,
                },
                consumedLots: deductionDetails,
            };
        });
    }
    async cancelJob(id) {
        const job = await this.prisma.grindingJob.findUnique({
            where: { id },
            include: { grinding_job_lots: true },
        });
        if (!job)
            throw new common_1.NotFoundException('Grinding job not found');
        if (job.status === 'COMPLETED') {
            throw new common_1.BadRequestException('Cannot cancel an already completed grinding job.');
        }
        if (job.status === 'CANCELLED') {
            throw new common_1.BadRequestException('Grinding job is already cancelled.');
        }
        return this.prisma.$transaction(async (tx) => {
            await tx.grindingJob.update({
                where: { id },
                data: { status: 'CANCELLED' },
            });
            for (const jobLot of job.grinding_job_lots) {
                await tx.inventoryLot.update({
                    where: { id: jobLot.inventoryLotId },
                    data: {
                        availableWeightKg: { increment: jobLot.allocatedKg },
                        reservedWeightKg: { decrement: jobLot.allocatedKg },
                    },
                });
            }
            return { success: true, message: `Grinding job ${job.jobNo} cancelled and stock reservations released.` };
        });
    }
};
exports.GrindingService = GrindingService;
exports.GrindingService = GrindingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], GrindingService);
//# sourceMappingURL=grinding.service.js.map