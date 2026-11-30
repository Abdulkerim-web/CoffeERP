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
exports.PackagingService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const fulfillment_service_1 = require("../fulfillment/fulfillment.service");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_thresholds_config_1 = require("../notifications/notification-thresholds.config");
let PackagingService = class PackagingService {
    constructor(prisma, fulfillmentService, notificationsService) {
        this.prisma = prisma;
        this.fulfillmentService = fulfillmentService;
        this.notificationsService = notificationsService;
    }
    async getStats() {
        const [totalJobs, pendingJobs, inProgressJobs, completedJobs, cancelledJobs, completedAggregates, wholeBeanAgg, groundAgg, materials, finishedGoodsStock,] = await Promise.all([
            this.prisma.packingJob.count(),
            this.prisma.packingJob.count({ where: { status: { in: ['PENDING', 'SCHEDULED'] } } }),
            this.prisma.packingJob.count({ where: { status: 'IN_PROGRESS' } }),
            this.prisma.packingJob.count({ where: { status: 'COMPLETED' } }),
            this.prisma.packingJob.count({ where: { status: 'CANCELLED' } }),
            this.prisma.packingJob.aggregate({
                where: { status: 'COMPLETED' },
                _sum: {
                    actualPackagedWeightKg: true,
                    actualCoffeeConsumedKg: true,
                    actualQuantity: true,
                    damagedPackages: true,
                    coffeeLossKg: true,
                },
                _avg: {
                    yieldPercent: true,
                    lossPercent: true,
                },
            }),
            this.prisma.packingJob.aggregate({
                where: { status: 'COMPLETED', productForm: 'WHOLE_BEAN' },
                _sum: { actualQuantity: true, actualPackagedWeightKg: true },
            }),
            this.prisma.packingJob.aggregate({
                where: { status: 'COMPLETED', productForm: 'GROUND' },
                _sum: { actualQuantity: true, actualPackagedWeightKg: true },
            }),
            this.prisma.packingMaterial.findMany({
                where: { isActive: true },
                orderBy: { name: 'asc' },
            }),
            this.prisma.inventoryLot.aggregate({
                where: { type: 'PACKED', isActive: true },
                _sum: { availableWeightKg: true, totalWeightKg: true, packageCount: true },
                _count: { id: true },
            }),
        ]);
        const totalCoffeePackagedKg = Number((completedAggregates._sum.actualPackagedWeightKg || 0).toFixed(2));
        const totalCoffeeConsumedKg = Number((completedAggregates._sum.actualCoffeeConsumedKg || 0).toFixed(2));
        const totalPackagesProduced = completedAggregates._sum.actualQuantity || 0;
        const totalDamagedPackages = completedAggregates._sum.damagedPackages || 0;
        const totalCoffeeLossKg = Number((completedAggregates._sum.coffeeLossKg || 0).toFixed(2));
        const avgYieldPercent = Number((completedAggregates._avg.yieldPercent || 0).toFixed(2));
        const avgLossPercent = Number((completedAggregates._avg.lossPercent || 0).toFixed(2));
        return {
            totalJobs,
            pendingJobs,
            inProgressJobs,
            completedJobs,
            cancelledJobs,
            totalCoffeePackagedKg,
            totalCoffeeConsumedKg,
            totalPackagesProduced,
            wholeBeanPackagesProduced: wholeBeanAgg._sum.actualQuantity || 0,
            groundPackagesProduced: groundAgg._sum.actualQuantity || 0,
            totalDamagedPackages,
            totalCoffeeLossKg,
            avgYieldPercent,
            avgLossPercent,
            materials: materials.map((m) => ({
                id: m.id,
                name: m.name,
                unit: m.unit,
                stockQty: m.stockQty,
                reorderLevel: m.reorderLevel,
                unitCost: m.unitCost,
                isLowStock: m.stockQty <= m.reorderLevel,
            })),
            finishedGoodsStock: {
                activeLots: finishedGoodsStock._count.id || 0,
                availableKg: Number((finishedGoodsStock._sum.availableWeightKg || 0).toFixed(2)),
                totalKg: Number((finishedGoodsStock._sum.totalWeightKg || 0).toFixed(2)),
                totalPackages: finishedGoodsStock._sum.packageCount || 0,
            },
        };
    }
    async getPackageSizes() {
        return this.prisma.packageSize.findMany({
            where: { isActive: true },
            orderBy: { weightKg: 'asc' },
        });
    }
    async getPackagingMaterials() {
        return this.prisma.packingMaterial.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' },
        });
    }
    async replenishPackagingMaterial(id, dto) {
        const mat = await this.prisma.packingMaterial.findUnique({ where: { id } });
        if (!mat)
            throw new common_1.NotFoundException('Packaging material not found');
        const qty = Number(dto.quantity);
        if (!Number.isFinite(qty) || qty <= 0) {
            throw new common_1.BadRequestException('Replenish quantity must be a positive number');
        }
        return this.prisma.packingMaterial.update({
            where: { id },
            data: {
                stockQty: { increment: qty },
                unitCost: dto.unitCost ? Number(dto.unitCost) : mat.unitCost,
            },
        });
    }
    async getEligibleBulkLots(productForm, originId, roastLevel) {
        const targetType = productForm === 'WHOLE_BEAN' ? 'ROASTED' : 'GROUND';
        const where = {
            type: targetType,
            isActive: true,
            availableWeightKg: { gt: 0 },
            ...(targetType === 'ROASTED' ? { custodyStatus: 'ACCEPTED_BY_STOREKEEPER' } : {}),
        };
        if (originId)
            where.originId = originId;
        if (roastLevel)
            where.roastLevel = roastLevel;
        return this.prisma.inventoryLot.findMany({
            where,
            orderBy: { createdAt: 'asc' },
            include: {
                coffee_origins: true,
                warehouses: true,
                roasting_batch_output: {
                    select: { id: true, batchNo: true, roastLevel: true, greenInputKg: true, roastedOutputKg: true },
                },
                grinding_output: {
                    select: { id: true, jobNo: true, grindSize: true, actualInputKg: true, actualOutputKg: true },
                },
            },
        });
    }
    async findAll(query) {
        const { page = 1, limit = 20, search } = query;
        const skip = (page - 1) * limit;
        const where = {};
        if (query.status && query.status !== 'ALL')
            where.status = query.status;
        if (query.productForm && query.productForm !== 'ALL')
            where.productForm = query.productForm;
        if (query.originId)
            where.originId = query.originId;
        if (query.roastLevel)
            where.roastLevel = query.roastLevel;
        if (search) {
            where.OR = [
                { jobNo: { contains: search, mode: 'insensitive' } },
                { coffee_origins: { name: { contains: search, mode: 'insensitive' } } },
            ];
        }
        const [data, total] = await Promise.all([
            this.prisma.packingJob.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    coffee_origins: true,
                    package_sizes: true,
                    packing_materials: true,
                    orders: {
                        select: {
                            id: true,
                            orderNo: true,
                            isUrgent: true,
                            priority: true,
                            status: true,
                            customers: { select: { name: true } },
                        },
                    },
                    users: { select: { id: true, name: true, email: true } },
                    output_lot: {
                        select: { id: true, lotNo: true, totalWeightKg: true, availableWeightKg: true, warehouses: { select: { name: true } } },
                    },
                    packing_job_lots: {
                        include: {
                            inventory_lots: {
                                select: { id: true, lotNo: true, type: true, roastLevel: true, availableWeightKg: true, warehouses: { select: { name: true } } },
                            },
                        },
                        orderBy: { sequence: 'asc' },
                    },
                },
            }),
            this.prisma.packingJob.count({ where }),
        ]);
        data.sort((a, b) => {
            const urgDiff = (b.orders?.isUrgent ? 1 : 0) - (a.orders?.isUrgent ? 1 : 0);
            if (urgDiff !== 0)
                return urgDiff;
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findOne(id) {
        const job = await this.prisma.packingJob.findUnique({
            where: { id },
            include: {
                coffee_origins: true,
                package_sizes: true,
                packing_materials: true,
                users: { select: { id: true, name: true, email: true } },
                output_lot: {
                    include: {
                        coffee_origins: true,
                        warehouses: true,
                        package_sizes: true,
                        packing_materials: true,
                        inventory_ledger: { orderBy: { createdAt: 'desc' } },
                    },
                },
                packing_job_lots: {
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
                                grinding_output: {
                                    include: {
                                        grinding_job_lots: {
                                            include: {
                                                inventory_lots: {
                                                    include: {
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
                                        },
                                    },
                                },
                            },
                        },
                    },
                    orderBy: { sequence: 'asc' },
                },
            },
        });
        if (!job)
            throw new common_1.NotFoundException('Packaging job not found');
        return job;
    }
    async getTraceability(id) {
        const job = await this.findOne(id);
        const sourceLotsTraceability = job.packing_job_lots.map((pjl) => {
            const bLot = pjl.inventory_lots;
            const isGround = bLot.type === 'GROUND';
            if (isGround) {
                const gJob = bLot.grinding_output;
                const roastedLots = gJob?.grinding_job_lots?.map((gjl) => {
                    const rLot = gjl.inventory_lots;
                    const rBatch = rLot.roasting_batch_output;
                    const greenLots = rBatch?.roasting_jobs?.roasting_job_lots?.map((rjl) => {
                        const grLot = rjl.inventory_lots;
                        const rec = grLot.receiving_records;
                        return {
                            greenLotId: grLot.id,
                            greenLotNo: grLot.lotNo,
                            grade: grLot.grade,
                            supplier: rec?.suppliers ? { id: rec.suppliers.id, name: rec.suppliers.name, supplierId: rec.suppliers.supplierId } : null,
                            purchaseOrderNo: rec?.purchase_orders?.orderNo || null,
                            grnNumber: rec?.grnNumber || null,
                        };
                    }) || [];
                    return {
                        roastedLotNo: rLot.lotNo,
                        roastLevel: rLot.roastLevel,
                        roastingBatchNo: rBatch?.batchNo || null,
                        greenLots,
                    };
                }) || [];
                return {
                    sourceLotType: 'GROUND',
                    lotNo: bLot.lotNo,
                    allocatedKg: pjl.allocatedKg,
                    consumedKg: pjl.consumedKg,
                    grindingJob: gJob ? {
                        jobNo: gJob.jobNo,
                        grindSize: gJob.grindSize,
                        yieldPercent: gJob.yieldPercent,
                    } : null,
                    roastedLots,
                };
            }
            else {
                const rBatch = bLot.roasting_batch_output;
                const greenLots = rBatch?.roasting_jobs?.roasting_job_lots?.map((rjl) => {
                    const grLot = rjl.inventory_lots;
                    const rec = grLot.receiving_records;
                    return {
                        greenLotId: grLot.id,
                        greenLotNo: grLot.lotNo,
                        grade: grLot.grade,
                        supplier: rec?.suppliers ? { id: rec.suppliers.id, name: rec.suppliers.name, supplierId: rec.suppliers.supplierId } : null,
                        purchaseOrderNo: rec?.purchase_orders?.orderNo || null,
                        grnNumber: rec?.grnNumber || null,
                    };
                }) || [];
                return {
                    sourceLotType: 'ROASTED',
                    lotNo: bLot.lotNo,
                    roastLevel: bLot.roastLevel,
                    allocatedKg: pjl.allocatedKg,
                    consumedKg: pjl.consumedKg,
                    roastingBatch: rBatch ? {
                        batchNo: rBatch.batchNo,
                        greenInputKg: rBatch.greenInputKg,
                        roastedOutputKg: rBatch.roastedOutputKg,
                        yieldPercent: rBatch.yieldPercent,
                    } : null,
                    greenLots,
                };
            }
        });
        return {
            packagingJob: {
                id: job.id,
                jobNo: job.jobNo,
                status: job.status,
                productForm: job.productForm,
                origin: job.coffee_origins?.name || null,
                roastLevel: job.roastLevel,
                packageSize: job.package_sizes?.name || null,
                packagingMaterial: job.packing_materials?.name || null,
                plannedQuantity: job.plannedQuantity || job.quantity,
                actualQuantity: job.actualQuantity,
                damagedPackages: job.damagedPackages || 0,
                actualCoffeeConsumedKg: job.actualCoffeeConsumedKg,
                actualPackagedWeightKg: job.actualPackagedWeightKg,
                coffeeLossKg: job.coffeeLossKg,
                yieldPercent: job.yieldPercent,
                lossPercent: job.lossPercent,
                completedAt: job.completedAt,
            },
            finishedGoodsLot: job.output_lot ? {
                id: job.output_lot.id,
                lotNo: job.output_lot.lotNo,
                type: job.output_lot.type,
                productForm: job.output_lot.productForm,
                packageCount: job.output_lot.packageCount,
                totalWeightKg: job.output_lot.totalWeightKg,
                availableWeightKg: job.output_lot.availableWeightKg,
                warehouse: job.output_lot.warehouses?.name || 'Finished Goods Store',
            } : null,
            sourceLotsTraceability,
        };
    }
    async create(dto, userId) {
        const plannedQty = Number(dto.plannedQuantity);
        if (!Number.isInteger(plannedQty) || plannedQty <= 0) {
            throw new common_1.BadRequestException('Planned quantity must be a positive whole number of packages.');
        }
        if (!dto.lots || dto.lots.length === 0) {
            throw new common_1.BadRequestException('At least one source bulk coffee inventory lot must be allocated for packaging.');
        }
        const pkgSize = await this.prisma.packageSize.findUnique({ where: { id: dto.packageSizeId } });
        if (!pkgSize)
            throw new common_1.BadRequestException(`Package size ID "${dto.packageSizeId}" not found.`);
        const expectedCoffeeWeight = Number((plannedQty * pkgSize.weightKg).toFixed(2));
        const material = await this.prisma.packingMaterial.findUnique({ where: { id: dto.materialId } });
        if (!material)
            throw new common_1.BadRequestException(`Packaging material ID "${dto.materialId}" not found.`);
        if (material.stockQty < plannedQty) {
            throw new common_1.BadRequestException(`Insufficient packaging material in stock for "${material.name}". Required: ${plannedQty} ${material.unit}, Available: ${material.stockQty} ${material.unit}.`);
        }
        const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: dto.originId } });
        if (!origin)
            throw new common_1.BadRequestException(`Coffee origin ID "${dto.originId}" not found.`);
        const lotIds = dto.lots.map((l) => l.lotId);
        const sourceLots = await this.prisma.inventoryLot.findMany({
            where: { id: { in: lotIds } },
            include: { coffee_origins: true },
        });
        if (sourceLots.length !== lotIds.length) {
            throw new common_1.BadRequestException('One or more selected bulk coffee inventory lots could not be found.');
        }
        const lotMap = new Map(sourceLots.map((l) => [l.id, l]));
        const expectedLotType = dto.productForm === 'WHOLE_BEAN' ? 'ROASTED' : 'GROUND';
        let totalAllocatedKg = 0;
        for (const alloc of dto.lots) {
            const lot = lotMap.get(alloc.lotId);
            if (!lot)
                throw new common_1.BadRequestException(`Lot ${alloc.lotId} not found.`);
            const allocQty = Number(alloc.quantityKg);
            if (!Number.isFinite(allocQty) || allocQty <= 0) {
                throw new common_1.BadRequestException(`Allocation quantity for lot ${lot.lotNo} must be a positive number.`);
            }
            if (lot.type !== expectedLotType) {
                throw new common_1.BadRequestException(`Product form mismatch: "${dto.productForm}" packaging jobs must consume "${expectedLotType}" bulk inventory. Lot ${lot.lotNo} has type "${lot.type}".`);
            }
            if (lot.type === 'ROASTED' && lot.custodyStatus && lot.custodyStatus !== 'ACCEPTED_BY_STOREKEEPER') {
                throw new common_1.BadRequestException(`Lot ${lot.lotNo} is in custody status "${lot.custodyStatus}" and cannot be packaged until Storekeeper accepts receipt.`);
            }
            const protectedReserveKg = Number(lot.reserveAllocatedKg || 0);
            if (lot.isReserveStock && protectedReserveKg > 0) {
                const customerEligibleKg = Math.max(0, Number((lot.availableWeightKg - protectedReserveKg).toFixed(2)));
                if (allocQty > customerEligibleKg + 0.05) {
                    throw new common_1.BadRequestException(`Cannot allocate ${allocQty} kg from lot ${lot.lotNo}: ${protectedReserveKg} kg is protected reserve stock (only ${customerEligibleKg} kg is available for regular packaging).`);
                }
            }
            if (!lot.isActive) {
                throw new common_1.BadRequestException(`Lot ${lot.lotNo} is inactive and cannot be allocated for packaging.`);
            }
            if (lot.originId !== dto.originId) {
                throw new common_1.BadRequestException(`Origin mismatch: Packaging jobs cannot mix different coffee origins. Lot ${lot.lotNo} has origin "${lot.coffee_origins.name}" while this job requires "${origin.name}".`);
            }
            if (lot.roastLevel !== dto.roastLevel) {
                throw new common_1.BadRequestException(`Roast level mismatch: Packaging jobs cannot mix different roast levels. Lot ${lot.lotNo} is "${lot.roastLevel}" while this job is specified as "${dto.roastLevel}".`);
            }
            if (allocQty > lot.availableWeightKg) {
                throw new common_1.BadRequestException(`Allocation of ${allocQty} kg exceeds available stock (${lot.availableWeightKg} kg) for lot ${lot.lotNo}.`);
            }
            totalAllocatedKg += allocQty;
        }
        if (Math.abs(totalAllocatedKg - expectedCoffeeWeight) > 0.05 && totalAllocatedKg < expectedCoffeeWeight) {
            throw new common_1.BadRequestException(`Total allocated bulk coffee (${totalAllocatedKg} kg) is less than the required weight for ${plannedQty} × ${pkgSize.name} (${expectedCoffeeWeight} kg).`);
        }
        let storekeeperId = userId;
        if (!storekeeperId) {
            const anyUser = await this.prisma.user.findFirst({ where: { status: 'ACTIVE' } });
            storekeeperId = anyUser?.id || '';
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
            const lastJob = await tx.packingJob.findFirst({
                where: { jobNo: { startsWith: `PKJ-${new Date().getFullYear()}-` } },
                orderBy: { createdAt: 'desc' },
                select: { jobNo: true },
            });
            let nextNum = 1;
            if (lastJob?.jobNo) {
                const parts = lastJob.jobNo.split('-');
                const lastSeq = parseInt(parts[parts.length - 1], 10);
                if (!isNaN(lastSeq))
                    nextNum = lastSeq + 1;
            }
            let jobNo = `PKJ-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
            while (await tx.packingJob.findUnique({ where: { jobNo } })) {
                nextNum++;
                jobNo = `PKJ-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
            }
            const job = await tx.packingJob.create({
                data: {
                    jobNo,
                    storekeeperById: storekeeperId,
                    packageSizeId: dto.packageSizeId,
                    materialId: dto.materialId,
                    productForm: dto.productForm,
                    originId: dto.originId,
                    roastLevel: dto.roastLevel,
                    plannedQuantity: plannedQty,
                    quantity: plannedQty,
                    totalWeightKg: expectedCoffeeWeight,
                    status: 'SCHEDULED',
                    notes: dto.notes || null,
                },
            });
            for (let i = 0; i < dto.lots.length; i++) {
                const alloc = dto.lots[i];
                await tx.packingJobLot.create({
                    data: {
                        packingJobId: job.id,
                        inventoryLotId: alloc.lotId,
                        allocatedKg: alloc.quantityKg,
                        sequence: i + 1,
                    },
                });
            }
            return job;
        }, { maxWait: 15000, timeout: 30000 });
    }
    async startJob(id, notes) {
        const job = await this.prisma.packingJob.findUnique({ where: { id } });
        if (!job)
            throw new common_1.NotFoundException('Packaging job not found');
        if (job.status !== 'SCHEDULED' && job.status !== 'PENDING' && job.status !== 'IN_PROGRESS') {
            throw new common_1.BadRequestException(`Cannot start packaging job in status "${job.status}".`);
        }
        return this.prisma.packingJob.update({
            where: { id },
            data: {
                status: 'IN_PROGRESS',
                startedAt: job.startedAt || new Date(),
                notes: notes ? (job.notes ? `${job.notes}\n${notes}` : notes) : job.notes,
            },
            include: {
                coffee_origins: true,
                package_sizes: true,
                packing_materials: true,
            },
        });
    }
    async complete(id, dto, userId) {
        const job = await this.prisma.packingJob.findUnique({
            where: { id },
            include: {
                package_sizes: true,
                packing_materials: true,
                coffee_origins: true,
                packing_job_lots: {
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
            throw new common_1.NotFoundException('Packaging job not found');
        if (job.status === 'COMPLETED')
            throw new common_1.BadRequestException('Packaging job is already completed.');
        if (job.status === 'CANCELLED')
            throw new common_1.BadRequestException('Cannot complete a cancelled packaging job.');
        const actualQty = Number(dto.actualQuantity);
        if (!Number.isInteger(actualQty) || actualQty <= 0) {
            throw new common_1.BadRequestException('Actual quantity must be a positive integer of completed packages.');
        }
        const damagedPackages = Math.max(0, Number(dto.damagedPackages) || 0);
        const packageWeightKg = job.package_sizes.weightKg;
        const actualPackagedWeightKg = Number((actualQty * packageWeightKg).toFixed(2));
        const actualCoffeeConsumedKg = dto.actualCoffeeConsumedKg
            ? Number(dto.actualCoffeeConsumedKg)
            : job.totalWeightKg;
        if (!Number.isFinite(actualCoffeeConsumedKg) || actualCoffeeConsumedKg <= 0) {
            throw new common_1.BadRequestException('Actual bulk coffee consumed weight must be a positive number.');
        }
        if (actualPackagedWeightKg > actualCoffeeConsumedKg) {
            throw new common_1.BadRequestException(`Packaged coffee output weight (${actualPackagedWeightKg} kg) cannot exceed bulk coffee consumed weight (${actualCoffeeConsumedKg} kg). Packaging operations experience spillage, scale loss, or trimming.`);
        }
        const coffeeLossKg = Number((actualCoffeeConsumedKg - actualPackagedWeightKg).toFixed(2));
        const yieldPercent = Number(((actualPackagedWeightKg / actualCoffeeConsumedKg) * 100).toFixed(2));
        const lossPercent = Number(((coffeeLossKg / actualCoffeeConsumedKg) * 100).toFixed(2));
        const totalMaterialsUsed = actualQty + damagedPackages;
        if (job.materialId && job.packing_materials) {
            if (job.packing_materials.stockQty < totalMaterialsUsed) {
                throw new common_1.BadRequestException(`Insufficient packaging material stock for "${job.packing_materials.name}". Required: ${totalMaterialsUsed} units (${actualQty} good + ${damagedPackages} damaged), Available: ${job.packing_materials.stockQty} units.`);
            }
        }
        let targetWarehouseId = dto.warehouseId;
        if (!targetWarehouseId) {
            const finishedWh = await this.prisma.warehouse.findFirst({
                where: {
                    OR: [{ code: 'WH-FINISHED' }, { type: 'FINISHED_GOODS' }],
                },
            });
            targetWarehouseId = finishedWh?.id;
        }
        if (!targetWarehouseId) {
            const anyWh = await this.prisma.warehouse.findFirst();
            targetWarehouseId = anyWh?.id;
        }
        if (!targetWarehouseId) {
            throw new common_1.BadRequestException('No suitable warehouse found for finished goods output registration.');
        }
        return this.prisma.$transaction(async (tx) => {
            const statusUpdate = await tx.packingJob.updateMany({
                where: {
                    id,
                    status: { not: 'COMPLETED' },
                },
                data: {
                    status: 'COMPLETED',
                    completedAt: new Date(),
                    actualQuantity: actualQty,
                    damagedPackages,
                    actualCoffeeConsumedKg,
                    actualPackagedWeightKg,
                    coffeeLossKg,
                    yieldPercent,
                    lossPercent,
                    notes: dto.notes ? (job.notes ? `${job.notes}\n${dto.notes}` : dto.notes) : job.notes,
                },
            });
            if (statusUpdate.count === 0) {
                throw new common_1.BadRequestException(`Packaging job ${job.jobNo} has already been completed by another request.`);
            }
            if (job.materialId) {
                await tx.packingMaterial.update({
                    where: { id: job.materialId },
                    data: {
                        stockQty: { decrement: totalMaterialsUsed },
                    },
                });
                await tx.packingMaterialUsage.create({
                    data: {
                        packingJobId: job.id,
                        materialId: job.materialId,
                        quantityUsed: totalMaterialsUsed,
                    },
                });
                const linkedGeneralMaterial = await tx.generalMaterial.findFirst({
                    where: { packingMaterialId: job.materialId, isActive: true },
                });
                if (linkedGeneralMaterial && totalMaterialsUsed > 0) {
                    const availableQty = Number(linkedGeneralMaterial.quantityAvailable);
                    const deductQty = Math.min(availableQty, totalMaterialsUsed);
                    if (deductQty > 0) {
                        const updatedGm = await tx.generalMaterial.update({
                            where: { id: linkedGeneralMaterial.id },
                            data: {
                                quantityAvailable: { decrement: deductQty },
                                quantityConsumed: { increment: deductQty },
                            },
                        });
                        const recorderId = userId || (await tx.user.findFirst({ select: { id: true } }))?.id;
                        if (recorderId) {
                            await tx.materialStockMovement.create({
                                data: {
                                    movementNo: `MOV-PKG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                                    materialId: linkedGeneralMaterial.id,
                                    type: 'PACKAGING_CONSUMPTION',
                                    quantity: -deductQty,
                                    balanceAfter: Number(updatedGm.quantityAvailable),
                                    reference: job.jobNo,
                                    packingJobId: job.id,
                                    notes: `Packaging job ${job.jobNo} consumed ${totalMaterialsUsed} (${actualQty} good + ${damagedPackages} damaged)`,
                                    recordedById: recorderId,
                                },
                            });
                        }
                    }
                }
            }
            const jobLots = job.packing_job_lots;
            if (!jobLots || jobLots.length === 0) {
                throw new common_1.BadRequestException('No bulk coffee inventory lots assigned to this packaging job.');
            }
            let remainingToDeduct = actualCoffeeConsumedKg;
            const deductionDetails = [];
            for (const jobLot of jobLots) {
                if (remainingToDeduct <= 0.005)
                    break;
                const lot = jobLot.inventory_lots;
                const safeTotal = Math.max(0, Number(lot.totalWeightKg || 0));
                const safeReserved = Math.max(0, Number(lot.reservedWeightKg || 0));
                const rawDeduct = Math.min(remainingToDeduct, jobLot.allocatedKg, safeReserved, safeTotal);
                const deductQty = Math.min(rawDeduct, safeTotal, safeReserved);
                if (deductQty > 0) {
                    const newTotal = Math.max(0, Math.round((safeTotal - deductQty) * 100) / 100);
                    const newReserved = Math.max(0, Math.round((safeReserved - deductQty) * 100) / 100);
                    const updateResult = await tx.inventoryLot.updateMany({
                        where: {
                            id: lot.id,
                            totalWeightKg: { gte: deductQty },
                            reservedWeightKg: { gte: deductQty },
                        },
                        data: {
                            totalWeightKg: newTotal,
                            reservedWeightKg: newReserved,
                        },
                    });
                    if (updateResult.count === 0) {
                        const currentLot = await tx.inventoryLot.findUnique({
                            where: { id: lot.id },
                            select: { lotNo: true, totalWeightKg: true, reservedWeightKg: true },
                        });
                        throw new common_1.BadRequestException(`Insufficient inventory in bulk lot ${currentLot?.lotNo || lot.id}. Required: ${deductQty} kg, Physical: ${currentLot?.totalWeightKg || 0} kg, Reserved: ${currentLot?.reservedWeightKg || 0} kg.`);
                    }
                    await tx.packingJobLot.update({
                        where: { id: jobLot.id },
                        data: { consumedKg: deductQty },
                    });
                    const newBalance = Math.max(0, Number((lot.totalWeightKg - deductQty).toFixed(2)));
                    await tx.inventoryLedger.create({
                        data: {
                            lotId: lot.id,
                            type: 'OUT',
                            quantity: deductQty,
                            balanceAfter: newBalance,
                            reference: `Packaging Job: ${job.jobNo}`,
                            notes: `${job.productForm === 'WHOLE_BEAN' ? 'Roasted whole beans' : 'Ground coffee'} consumed into ${actualQty} × ${job.package_sizes.name} packages. Loss: ${coffeeLossKg} kg (${lossPercent}%)`,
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
                throw new common_1.BadRequestException(`Insufficient reserved bulk coffee inventory. Still need ${remainingToDeduct.toFixed(2)} kg. Verify job allocation.`);
            }
            const lastLot = await tx.inventoryLot.findFirst({
                where: { lotNo: { startsWith: `PKG-${new Date().getFullYear()}-` } },
                orderBy: { createdAt: 'desc' },
                select: { lotNo: true },
            });
            let nextLotNum = 1;
            if (lastLot?.lotNo) {
                const parts = lastLot.lotNo.split('-');
                const lastSeq = parseInt(parts[parts.length - 1], 10);
                if (!isNaN(lastSeq))
                    nextLotNum = lastSeq + 1;
            }
            let outputLotNo = `PKG-${new Date().getFullYear()}-${String(nextLotNum).padStart(4, '0')}`;
            while (await tx.inventoryLot.findUnique({ where: { lotNo: outputLotNo } })) {
                nextLotNum++;
                outputLotNo = `PKG-${new Date().getFullYear()}-${String(nextLotNum).padStart(4, '0')}`;
            }
            const finishedGoodsLot = await tx.inventoryLot.create({
                data: {
                    lotNo: outputLotNo,
                    originId: job.originId || jobLots[0].inventory_lots.originId,
                    warehouseId: targetWarehouseId,
                    type: 'PACKED',
                    productForm: job.productForm,
                    roastLevel: job.roastLevel || jobLots[0].inventory_lots.roastLevel,
                    packageSizeId: job.packageSizeId,
                    packagingMaterialId: job.materialId,
                    packageCount: actualQty,
                    totalWeightKg: actualPackagedWeightKg,
                    availableWeightKg: actualPackagedWeightKg,
                    reservedWeightKg: 0,
                    isActive: true,
                    notes: `Finished goods (${job.productForm === 'WHOLE_BEAN' ? 'Whole Roasted Beans' : 'Ground Coffee'}) produced from packaging job ${job.jobNo}. ${actualQty} bags × ${job.package_sizes.name} (${packageWeightKg} kg). Material: ${job.packing_materials?.name || 'Standard'}. Consumed: ${actualCoffeeConsumedKg} kg bulk coffee, Yield: ${yieldPercent}%, Coffee Loss: ${coffeeLossKg} kg (${lossPercent}%), Damaged Packages: ${damagedPackages}. Source bulk lots: ${deductionDetails.map((d) => d.lotNo).join(', ')}`,
                },
            });
            await tx.inventoryLedger.create({
                data: {
                    lotId: finishedGoodsLot.id,
                    type: 'IN',
                    quantity: actualPackagedWeightKg,
                    balanceAfter: actualPackagedWeightKg,
                    reference: `Packaging Job: ${job.jobNo}`,
                    notes: `Packaged finished goods registered in warehouse. ${actualQty} packages × ${job.package_sizes.name} (${job.productForm})`,
                },
            });
            await tx.packingJob.update({
                where: { id },
                data: { outputLotId: finishedGoodsLot.id },
            });
            let linkedOrderNo = null;
            let linkedOrderCustomerId = null;
            let nextLinkedOrderStatus = null;
            if (job.orderId) {
                const linkedOrder = await tx.order.findUnique({
                    where: { id: job.orderId },
                    include: { order_line_items: true },
                });
                if (linkedOrder) {
                    linkedOrderNo = linkedOrder.orderNo;
                    linkedOrderCustomerId = linkedOrder.customerId;
                    const matchingLine = linkedOrder.order_line_items.find((li) => li.originId === (job.originId || finishedGoodsLot.originId) &&
                        li.productForm === job.productForm);
                    const targetReserveKg = matchingLine
                        ? Math.min(finishedGoodsLot.availableWeightKg, matchingLine.weightKg)
                        : finishedGoodsLot.availableWeightKg;
                    const reserveBags = Math.min(actualQty, matchingLine?.quantity ?? actualQty);
                    if (targetReserveKg > 0) {
                        await tx.inventoryLot.update({
                            where: { id: finishedGoodsLot.id },
                            data: {
                                availableWeightKg: { decrement: targetReserveKg },
                                reservedWeightKg: { increment: targetReserveKg },
                            },
                        });
                        await tx.inventoryReservation.create({
                            data: {
                                lotId: finishedGoodsLot.id,
                                orderId: linkedOrder.id,
                                quantityKg: targetReserveKg,
                                packageCount: reserveBags,
                                status: 'ACTIVE',
                            },
                        });
                    }
                    const allReservations = await tx.inventoryReservation.findMany({
                        where: { orderId: linkedOrder.id, status: 'ACTIVE' },
                    });
                    const totalReservedKg = allReservations.reduce((s, r) => s + r.quantityKg, 0);
                    const totalOrderedKg = linkedOrder.order_line_items.reduce((s, li) => s + li.weightKg, 0);
                    const nextOrderStatus = totalReservedKg + 0.05 >= totalOrderedKg ? 'PACKED' : 'PARTIALLY_FULFILLED';
                    nextLinkedOrderStatus = nextOrderStatus;
                    await tx.order.update({
                        where: { id: linkedOrder.id },
                        data: { status: nextOrderStatus },
                    });
                    if (nextOrderStatus === 'PACKED' && this.fulfillmentService) {
                        await this.fulfillmentService.ensureFulfillmentForOrder(tx, linkedOrder.id);
                    }
                }
            }
            return {
                jobId: job.id,
                jobNo: job.jobNo,
                status: 'COMPLETED',
                productForm: job.productForm,
                packageSize: job.package_sizes.name,
                actualQuantity: actualQty,
                damagedPackages,
                actualCoffeeConsumedKg,
                actualPackagedWeightKg,
                coffeeLossKg,
                yieldPercent,
                lossPercent,
                finishedGoodsLot: {
                    id: finishedGoodsLot.id,
                    lotNo: finishedGoodsLot.lotNo,
                    totalWeightKg: finishedGoodsLot.totalWeightKg,
                    packageCount: finishedGoodsLot.packageCount,
                    productForm: finishedGoodsLot.productForm,
                    type: finishedGoodsLot.type,
                    warehouseId: finishedGoodsLot.warehouseId,
                },
                consumedLots: deductionDetails,
                _meta: { linkedOrderNo, linkedOrderCustomerId, nextLinkedOrderStatus },
            };
        }, { maxWait: 15000, timeout: 35000 }).then(async (res) => {
            const { _meta, ...publicRes } = res;
            const targetQty = job.plannedQuantity || job.quantity || actualQty;
            const hasException = damagedPackages > 0 ||
                lossPercent > notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.SIGNIFICANT_PACKAGING_LOSS_PCT ||
                actualQty < targetQty;
            if (_meta.nextLinkedOrderStatus === 'PACKED' && _meta.linkedOrderNo && _meta.linkedOrderCustomerId && job.orderId) {
                await this.notificationsService?.notifyCustomerByCustomerId?.({
                    customerId: _meta.linkedOrderCustomerId,
                    type: 'ORDER',
                    priority: 'MEDIUM',
                    actionRequired: false,
                    category: 'PRODUCTION',
                    dedupeKey: `cust-order-packed-${job.orderId}`,
                    title: `Order Packaged & Ready — ${_meta.linkedOrderNo}`,
                    message: `Your order ${_meta.linkedOrderNo} (${actualPackagedWeightKg} kg) has finished packaging and is being prepared for delivery.`,
                    entityType: 'Order',
                    entityId: job.orderId,
                });
            }
            if (hasException) {
                await this.notificationsService?.notifyManagersEvent({
                    type: 'STOCK_ALERT',
                    priority: 'HIGH',
                    actionRequired: true,
                    category: 'PRODUCTION',
                    dedupeKey: `packaging-exception-${job.id}`,
                    title: `Packaging Discrepancy / Loss — ${job.jobNo}`,
                    message: `Packaging job ${job.jobNo} (${job.coffee_origins?.name || 'Coffee'}) produced ${actualQty}/${targetQty} packages (${damagedPackages} damaged, ${lossPercent}% coffee loss). Review packaging output.`,
                    entityType: 'PACKING_JOB',
                    entityId: job.id,
                });
            }
            else if (_meta.nextLinkedOrderStatus === 'PACKED' && _meta.linkedOrderNo) {
                await this.notificationsService?.notifyManagersEvent({
                    type: 'ORDER',
                    priority: 'LOW',
                    actionRequired: false,
                    category: 'PRODUCTION',
                    dedupeKey: `packaging-order-ready-${job.orderId}`,
                    title: `Order Packaged & Ready for Fulfillment — ${_meta.linkedOrderNo}`,
                    message: `Packaging job ${job.jobNo} completed ${actualQty} × ${job.package_sizes.name} (${actualPackagedWeightKg} kg) for ${_meta.linkedOrderNo}.`,
                    entityType: 'Order',
                    entityId: job.orderId,
                });
            }
            return publicRes;
        });
    }
    async assignLotsToJob(jobId, lots) {
        const job = await this.prisma.packingJob.findUnique({
            where: { id: jobId },
            include: { packing_job_lots: true },
        });
        if (!job)
            throw new common_1.NotFoundException('Packaging job not found.');
        if (job.status === 'COMPLETED' || job.status === 'CANCELLED') {
            throw new common_1.BadRequestException(`Cannot assign lots to a ${job.status} packaging job.`);
        }
        if (job.packing_job_lots.length > 0) {
            throw new common_1.BadRequestException('Bulk coffee lots are already assigned to this packaging job.');
        }
        if (!Array.isArray(lots) || lots.length === 0) {
            throw new common_1.BadRequestException('At least one bulk coffee lot allocation is required.');
        }
        const expectedLotType = job.productForm === 'GROUND' ? 'GROUND' : 'ROASTED';
        const totalAllocated = lots.reduce((s, l) => s + Number(l.quantityKg), 0);
        if (!Number.isFinite(totalAllocated) || totalAllocated <= 0) {
            throw new common_1.BadRequestException('Allocated weight must be greater than zero.');
        }
        if (totalAllocated > job.totalWeightKg + 0.05) {
            throw new common_1.BadRequestException(`Allocated weight (${totalAllocated} kg) cannot exceed packaging job target (${job.totalWeightKg} kg).`);
        }
        return this.prisma.$transaction(async (tx) => {
            for (let i = 0; i < lots.length; i++) {
                const alloc = lots[i];
                const qtyKg = Number(alloc.quantityKg);
                const lot = await tx.inventoryLot.findUnique({ where: { id: alloc.lotId } });
                if (!lot || !lot.isActive) {
                    throw new common_1.BadRequestException(`Bulk lot ${alloc.lotId} not found or inactive.`);
                }
                if (lot.type !== expectedLotType) {
                    throw new common_1.BadRequestException(`Lot ${lot.lotNo} is type ${lot.type}, expected ${expectedLotType} for ${job.productForm}.`);
                }
                if (lot.type === 'ROASTED' && lot.custodyStatus && lot.custodyStatus !== 'ACCEPTED_BY_STOREKEEPER') {
                    throw new common_1.BadRequestException(`Lot ${lot.lotNo} is in custody status "${lot.custodyStatus}" and cannot be packaged until Storekeeper accepts receipt.`);
                }
                const protectedReserveKg = Number(lot.reserveAllocatedKg || 0);
                if (lot.isReserveStock && protectedReserveKg > 0 && job.orderId) {
                    const customerEligibleKg = Math.max(0, Number((lot.availableWeightKg - protectedReserveKg).toFixed(2)));
                    if (qtyKg > customerEligibleKg + 0.05) {
                        throw new common_1.BadRequestException(`Cannot allocate ${qtyKg} kg from lot ${lot.lotNo}: ${protectedReserveKg} kg is protected reserve stock (only ${customerEligibleKg} kg is available for regular customer packaging).`);
                    }
                }
                if (job.originId && lot.originId !== job.originId) {
                    throw new common_1.BadRequestException(`Lot ${lot.lotNo} origin does not match packaging job origin.`);
                }
                if (job.roastLevel && lot.roastLevel !== job.roastLevel) {
                    throw new common_1.BadRequestException(`Lot ${lot.lotNo} roast level does not match packaging job.`);
                }
                const safeAvail = Number(lot.availableWeightKg || 0);
                if (qtyKg > safeAvail + 0.01) {
                    throw new common_1.BadRequestException(`Insufficient available stock in lot ${lot.lotNo}.`);
                }
                const deductKg = Math.min(qtyKg, safeAvail);
                const newAvail = Math.max(0, Math.round((safeAvail - deductKg) * 100) / 100);
                const newReserved = Math.round((Number(lot.reservedWeightKg || 0) + deductKg) * 100) / 100;
                const res = await tx.inventoryLot.updateMany({
                    where: { id: lot.id, availableWeightKg: { gte: deductKg } },
                    data: {
                        availableWeightKg: newAvail,
                        reservedWeightKg: newReserved,
                    },
                });
                if (res.count === 0) {
                    throw new common_1.BadRequestException(`Insufficient available stock in lot ${lot.lotNo}.`);
                }
                await tx.packingJobLot.create({
                    data: {
                        packingJobId: job.id,
                        inventoryLotId: lot.id,
                        allocatedKg: Math.round(deductKg * 100) / 100,
                        sequence: i + 1,
                    },
                });
            }
            return tx.packingJob.findUnique({
                where: { id: job.id },
                include: {
                    coffee_origins: true,
                    package_sizes: true,
                    packing_materials: true,
                    packing_job_lots: { include: { inventory_lots: true }, orderBy: { sequence: 'asc' } },
                },
            });
        }, { timeout: 25000 });
    }
    async cancel(id) {
        const job = await this.prisma.packingJob.findUnique({
            where: { id },
            include: { packing_job_lots: true },
        });
        if (!job)
            throw new common_1.NotFoundException('Packaging job not found');
        if (job.status === 'COMPLETED') {
            throw new common_1.BadRequestException('Cannot cancel an already completed packaging job.');
        }
        if (job.status === 'CANCELLED') {
            throw new common_1.BadRequestException('Packaging job is already cancelled.');
        }
        return this.prisma.$transaction(async (tx) => {
            await tx.packingJob.update({
                where: { id },
                data: { status: 'CANCELLED' },
            });
            for (const jobLot of job.packing_job_lots) {
                await tx.inventoryLot.update({
                    where: { id: jobLot.inventoryLotId },
                    data: {
                        availableWeightKg: { increment: jobLot.allocatedKg },
                        reservedWeightKg: { decrement: jobLot.allocatedKg },
                    },
                });
            }
            return { success: true, message: `Packaging job ${job.jobNo} cancelled and bulk coffee reservations released.` };
        }, { maxWait: 15000, timeout: 30000 }).then(async (res) => {
            if (job.orderId) {
                await this.notificationsService?.notifyManagersEvent({
                    type: 'STOCK_ALERT',
                    priority: 'MEDIUM',
                    actionRequired: false,
                    category: 'PRODUCTION',
                    dedupeKey: `packaging-cancelled-${job.id}`,
                    title: `Packaging Job Cancelled — ${job.jobNo}`,
                    message: `Order-linked packaging job ${job.jobNo} was cancelled and bulk coffee reservations were released.`,
                    entityType: 'PACKING_JOB',
                    entityId: job.id,
                });
            }
            return res;
        });
    }
};
exports.PackagingService = PackagingService;
exports.PackagingService = PackagingService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        fulfillment_service_1.FulfillmentService,
        notifications_service_1.NotificationsService])
], PackagingService);
//# sourceMappingURL=packaging.service.js.map