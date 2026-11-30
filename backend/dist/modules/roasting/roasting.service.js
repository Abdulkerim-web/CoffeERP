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
exports.RoastingService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
let RoastingService = class RoastingService {
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
    }
    async getApprovedOrderQueue() {
        const [orders, yieldStandards] = await Promise.all([
            this.prisma.order.findMany({
                where: {
                    status: { in: ['APPROVED', 'IN_PRODUCTION'] },
                },
                include: {
                    customers: { select: { id: true, name: true, customerId: true } },
                    order_line_items: {
                        where: { productForm: { not: 'RAW' } },
                        include: {
                            coffee_origins: { select: { id: true, name: true, code: true } },
                            package_sizes: { select: { id: true, name: true, weightKg: true } },
                            packing_materials: { select: { id: true, name: true } },
                            green_handovers: {
                                include: {
                                    storekeeper: { select: { id: true, name: true } },
                                    roaster: { select: { id: true, name: true } },
                                    roasting_job: { select: { id: true, status: true } },
                                },
                                orderBy: { createdAt: 'desc' },
                            },
                        },
                    },
                    roasting_jobs: {
                        where: { status: { not: 'CANCELLED' } },
                        include: {
                            roasting_batches: true,
                            roasting_job_lots: { include: { inventory_lots: { select: { lotNo: true } } } },
                        },
                    },
                    packing_jobs: {
                        where: { status: { not: 'CANCELLED' } },
                    },
                },
                orderBy: { approvedAt: 'asc' },
            }),
            this.prisma.roastYieldStandard.findMany(),
        ]);
        const yieldMap = new Map(yieldStandards.map((y) => [y.roastLevel, y.expectedYieldPct]));
        const originIds = Array.from(new Set(orders.flatMap((o) => o.order_line_items.map((li) => li.originId))));
        const greenLots = originIds.length
            ? await this.prisma.inventoryLot.findMany({
                where: {
                    type: 'GREEN',
                    originId: { in: originIds },
                    isActive: true,
                    availableWeightKg: { gt: 0 },
                    OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
                },
                include: {
                    warehouses: { select: { id: true, name: true, code: true } },
                },
                orderBy: { createdAt: 'asc' },
            })
            : [];
        const items = [];
        for (const order of orders) {
            for (const li of order.order_line_items) {
                const reservedKg = Number(li.reservedFromStockKg || 0);
                const producedKg = Number(li.producedQtyKg || 0);
                const productionRequiredKg = Number(li.productionRequiredKg > 0
                    ? li.productionRequiredKg
                    : Math.max(0, Number((li.weightKg - reservedKg).toFixed(2))));
                const remainingProductionKg = Math.max(0, Number((productionRequiredKg - producedKg).toFixed(2)));
                if (productionRequiredKg <= 0.05 || remainingProductionKg <= 0.05) {
                    continue;
                }
                const verifiedHandover = (li.green_handovers || []).find((h) => ['VERIFIED', 'RESOLVED'].includes(h.status) &&
                    (!h.roasting_job || h.roasting_job.status !== 'COMPLETED')) ?? null;
                if (!verifiedHandover) {
                    continue;
                }
                const expectedYieldPct = yieldMap.get(li.roastLevel) ?? 85;
                const plannedRoastedOutputKg = remainingProductionKg;
                const plannedGreenInputKg = Number((plannedRoastedOutputKg / (expectedYieldPct / 100)).toFixed(2));
                const eligibleLots = greenLots.filter((g) => g.originId === li.originId);
                const availableGreenKg = Number(eligibleLots.reduce((s, g) => s + g.availableWeightKg, 0).toFixed(2));
                const existingRoastingJob = order.roasting_jobs.find((rj) => rj.originId === li.originId && rj.roastLevel === li.roastLevel) ?? null;
                const existingPackingJob = order.packing_jobs.find((pj) => pj.originId === li.originId &&
                    pj.roastLevel === li.roastLevel &&
                    pj.productForm === li.productForm) ?? null;
                items.push({
                    orderId: order.id,
                    orderNo: order.orderNo,
                    orderStatus: order.status,
                    isUrgent: Boolean(order.isUrgent),
                    priority: order.priority || 'NORMAL',
                    approvedAt: order.approvedAt,
                    deliveryDate: order.deliveryDate,
                    customer: order.customers,
                    lineItem: li,
                    orderedKg: li.weightKg,
                    reservedFromStockKg: reservedKg,
                    productionRequiredKg,
                    producedQtyKg: producedKg,
                    remainingProductionKg,
                    expectedYieldPct,
                    plannedRoastedOutputKg,
                    plannedGreenInputKg,
                    availableGreenKg,
                    hasEnoughGreen: availableGreenKg >= plannedGreenInputKg,
                    eligibleGreenLots: eligibleLots,
                    existingRoastingJob,
                    existingPackingJob,
                    verifiedHandover,
                });
            }
        }
        items.sort((a, b) => {
            const urgDiff = (b.isUrgent ? 1 : 0) - (a.isUrgent ? 1 : 0);
            if (urgDiff !== 0)
                return urgDiff;
            return new Date(a.approvedAt || 0).getTime() - new Date(b.approvedAt || 0).getTime();
        });
        return items;
    }
    async findAll(query) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 20;
        const skip = (page - 1) * limit;
        const where = {};
        if (query.status)
            where.status = query.status;
        if (query.originId)
            where.originId = query.originId;
        const [data, total] = await Promise.all([
            this.prisma.roastingJob.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    coffee_origins: true,
                    inventory_lots: { include: { coffee_origins: true, warehouses: true } },
                    machines: { select: { id: true, name: true, model: true, status: true } },
                    users: { select: { id: true, name: true, email: true } },
                    roasting_job_lots: {
                        include: {
                            inventory_lots: {
                                select: { id: true, lotNo: true, grade: true, totalWeightKg: true, availableWeightKg: true, reservedWeightKg: true },
                            },
                        },
                        orderBy: { sequence: 'asc' },
                    },
                    roasting_batches: {
                        include: {
                            output_lot: {
                                select: { id: true, lotNo: true, totalWeightKg: true, roastLevel: true, type: true },
                            },
                        },
                        orderBy: { startedAt: 'desc' },
                    },
                },
            }),
            this.prisma.roastingJob.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findOne(id) {
        const j = await this.prisma.roastingJob.findUnique({
            where: { id },
            include: {
                coffee_origins: true,
                machines: true,
                users: { select: { id: true, name: true, email: true } },
                orders: {
                    select: {
                        id: true,
                        orderNo: true,
                        status: true,
                        isUrgent: true,
                        green_coffee_handovers: {
                            select: {
                                id: true,
                                handoverNo: true,
                                status: true,
                                originId: true,
                                roastLevel: true,
                                dispatchedWeightKg: true,
                                receivedWeightKg: true,
                                weightDifferenceKg: true,
                                toleranceKg: true,
                                discrepancyStatus: true,
                                authorizedWeightKg: true,
                            },
                            orderBy: { createdAt: 'desc' },
                        },
                    },
                },
                green_handover: true,
                inventory_lots: {
                    include: {
                        coffee_origins: true,
                        warehouses: true,
                        receiving_records: {
                            include: { suppliers: { select: { name: true } } },
                        },
                    },
                },
                roasting_job_lots: {
                    include: {
                        inventory_lots: {
                            include: {
                                coffee_origins: true,
                                warehouses: true,
                                receiving_records: {
                                    include: { suppliers: { select: { name: true } } },
                                },
                            },
                        },
                    },
                    orderBy: { sequence: 'asc' },
                },
                roasting_batches: {
                    include: {
                        output_lot: {
                            include: { warehouses: true },
                        },
                    },
                    orderBy: { startedAt: 'desc' },
                },
            },
        });
        if (!j)
            throw new common_1.NotFoundException('Roasting job not found');
        return j;
    }
    async getEligibleGreenLots(originId) {
        const where = {
            type: 'GREEN',
            isActive: true,
            availableWeightKg: { gt: 0 },
        };
        if (originId) {
            where.originId = originId;
        }
        where.OR = [
            { receivingRecordId: null },
            { receiving_records: { status: 'ACCEPTED' } },
        ];
        return this.prisma.inventoryLot.findMany({
            where,
            orderBy: [
                { originId: 'asc' },
                { createdAt: 'asc' },
            ],
            include: {
                coffee_origins: { select: { id: true, name: true, region: true, code: true } },
                warehouses: { select: { id: true, name: true, code: true } },
                receiving_records: {
                    select: {
                        id: true,
                        grnNo: true,
                        status: true,
                        confirmedAt: true,
                        netWeightKg: true,
                        acceptedWeightKg: true,
                        suppliers: { select: { id: true, name: true } },
                    },
                },
            },
        });
    }
    async getBatches(query) {
        const page = Number(query.page) || 1;
        const limit = Number(query.limit) || 20;
        const { status, jobId } = query;
        const skip = (page - 1) * limit;
        const where = {};
        if (status)
            where.status = status;
        if (jobId)
            where.roastingJobId = jobId;
        const [data, total] = await Promise.all([
            this.prisma.roastingBatch.findMany({
                where,
                skip,
                take: limit,
                orderBy: { startedAt: 'desc' },
                include: {
                    output_lot: {
                        include: {
                            warehouses: { select: { id: true, name: true, code: true } },
                        },
                    },
                    roasting_jobs: {
                        include: {
                            coffee_origins: { select: { id: true, name: true, code: true, region: true } },
                            machines: { select: { id: true, name: true, model: true } },
                            users: { select: { id: true, name: true, email: true } },
                            roasting_job_lots: {
                                include: {
                                    inventory_lots: {
                                        select: { id: true, lotNo: true, grade: true, totalWeightKg: true },
                                    },
                                },
                            },
                        },
                    },
                },
            }),
            this.prisma.roastingBatch.count({ where }),
        ]);
        const enhancedData = data.map((b) => {
            const greenInput = b.greenInputKg;
            const roastedOutput = b.roastedOutputKg ?? 0;
            const roastLossKg = b.status === 'COMPLETED' ? Number((greenInput - roastedOutput).toFixed(2)) : null;
            const lossPercent = b.status === 'COMPLETED' && greenInput > 0
                ? Number(((roastLossKg / greenInput) * 100).toFixed(2))
                : null;
            return {
                ...b,
                roastLossKg,
                lossPercent,
            };
        });
        return (0, pagination_dto_1.paginate)(enhancedData, total, page, limit);
    }
    async findOneBatch(batchId) {
        const batch = await this.prisma.roastingBatch.findUnique({
            where: { id: batchId },
            include: {
                output_lot: {
                    include: {
                        warehouses: true,
                        inventory_ledger: { orderBy: { createdAt: 'desc' } },
                    },
                },
                roasting_jobs: {
                    include: {
                        coffee_origins: true,
                        machines: true,
                        users: { select: { id: true, name: true, email: true } },
                        roasting_job_lots: {
                            include: {
                                inventory_lots: {
                                    include: {
                                        coffee_origins: true,
                                        warehouses: true,
                                        receiving_records: { include: { suppliers: true } },
                                    },
                                },
                            },
                            orderBy: { sequence: 'asc' },
                        },
                    },
                },
            },
        });
        if (!batch)
            throw new common_1.NotFoundException('Roasting batch not found');
        const greenInput = batch.greenInputKg;
        const roastedOutput = batch.roastedOutputKg ?? 0;
        const roastLossKg = batch.status === 'COMPLETED' ? Number((greenInput - roastedOutput).toFixed(2)) : null;
        const lossPercent = b_status(batch.status, greenInput, roastLossKg);
        return {
            ...batch,
            roastLossKg,
            lossPercent,
        };
    }
    async create(data, assignedRoasterId) {
        const originId = data.originId;
        if (!originId)
            throw new common_1.BadRequestException('Coffee origin is required.');
        const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: originId } });
        if (!origin)
            throw new common_1.BadRequestException('Selected coffee origin does not exist.');
        const targetWeightKg = Number(data.targetWeightKg);
        if (!Number.isFinite(targetWeightKg) || targetWeightKg <= 0) {
            throw new common_1.BadRequestException('Target weight must be greater than zero.');
        }
        const orderId = data.orderId || null;
        let verifiedOrderHandoverId = null;
        if (orderId) {
            const order = await this.prisma.order.findUnique({ where: { id: orderId } });
            if (!order)
                throw new common_1.NotFoundException('Linked customer order not found.');
            if (!['APPROVED', 'CONFIRMED', 'IN_PRODUCTION'].includes(order.status)) {
                throw new common_1.BadRequestException(`Order ${order.orderNo} is in status ${order.status}. Only APPROVED or IN_PRODUCTION orders can initiate production.`);
            }
            const verifiedHandover = await this.prisma.greenCoffeeHandover.findFirst({
                where: {
                    orderId,
                    originId,
                    roastLevel: data.roastLevel,
                    status: { in: ['VERIFIED', 'RESOLVED'] },
                },
                include: { roasting_job: { select: { id: true, status: true } } },
                orderBy: { createdAt: 'desc' },
            });
            if (!verifiedHandover) {
                throw new common_1.BadRequestException(`Cannot create roasting job for order ${order.orderNo} before Storekeeper green coffee handover and Head Roaster receipt verification are completed.`);
            }
            verifiedOrderHandoverId = verifiedHandover.id;
            const duplicate = await this.prisma.roastingJob.findFirst({
                where: {
                    orderId,
                    originId,
                    roastLevel: data.roastLevel,
                    status: { not: 'CANCELLED' },
                    OR: [{ greenHandoverId: verifiedHandover.id }, { greenHandoverId: null }],
                },
            });
            if (duplicate) {
                throw new common_1.ConflictException(`A production roasting job (${duplicate.jobNo}) already exists for order ${order.orderNo}.`);
            }
        }
        let rawLots = [];
        if (Array.isArray(data.lots) && data.lots.length > 0) {
            rawLots = data.lots.map((l) => ({
                lotId: l.lotId,
                quantityKg: Number(l.quantityKg),
            }));
        }
        else if (data.lotId) {
            rawLots = [{ lotId: data.lotId, quantityKg: targetWeightKg }];
        }
        if (rawLots.length > 0) {
            const totalAllocated = rawLots.reduce((sum, l) => sum + l.quantityKg, 0);
            if (Math.abs(totalAllocated - targetWeightKg) > 0.05) {
                throw new common_1.BadRequestException(`Allocated lot quantities (${totalAllocated} kg) must match target weight (${targetWeightKg} kg).`);
            }
            const lotIds = rawLots.map((l) => l.lotId);
            if (new Set(lotIds).size !== lotIds.length) {
                throw new common_1.BadRequestException('Duplicate inventory lots in allocation list are not allowed.');
            }
            const lotDetails = await this.prisma.inventoryLot.findMany({
                where: { id: { in: lotIds } },
                include: {
                    coffee_origins: true,
                    receiving_records: true,
                },
            });
            if (lotDetails.length !== lotIds.length) {
                throw new common_1.BadRequestException('One or more selected inventory lots were not found.');
            }
            const nonGreenLots = lotDetails.filter((l) => l.type !== 'GREEN');
            if (nonGreenLots.length > 0) {
                throw new common_1.BadRequestException(`Cannot allocate non-green coffee lots: ${nonGreenLots.map((l) => l.lotNo).join(', ')}`);
            }
            const inactiveLots = lotDetails.filter((l) => !l.isActive);
            if (inactiveLots.length > 0) {
                throw new common_1.BadRequestException(`Cannot allocate inactive inventory lots: ${inactiveLots.map((l) => l.lotNo).join(', ')}`);
            }
            const wrongOriginLots = lotDetails.filter((l) => l.originId !== originId);
            if (wrongOriginLots.length > 0) {
                throw new common_1.BadRequestException(`One roasting batch must not mix different coffee origins. All allocated lots must belong to ${origin.name}. Invalid: ${wrongOriginLots.map((l) => `${l.lotNo} (${l.coffee_origins?.name})`).join(', ')}`);
            }
            const unacceptedLots = lotDetails.filter((l) => l.receiving_records && l.receiving_records.status !== 'ACCEPTED');
            if (unacceptedLots.length > 0) {
                throw new common_1.BadRequestException(`Cannot allocate lots that have not completed Storekeeper final acceptance: ${unacceptedLots.map((l) => `${l.lotNo} (${l.receiving_records?.status})`).join(', ')}`);
            }
            return this.prisma.$transaction(async (tx) => {
                for (const alloc of rawLots) {
                    const res = await tx.inventoryLot.updateMany({
                        where: {
                            id: alloc.lotId,
                            availableWeightKg: { gte: alloc.quantityKg },
                        },
                        data: {
                            availableWeightKg: { decrement: alloc.quantityKg },
                            reservedWeightKg: { increment: alloc.quantityKg },
                        },
                    });
                    if (res.count === 0) {
                        const currentLot = await tx.inventoryLot.findUnique({
                            where: { id: alloc.lotId },
                            select: { lotNo: true, availableWeightKg: true, reservedWeightKg: true },
                        });
                        throw new common_1.BadRequestException(`Insufficient available inventory in lot ${currentLot?.lotNo || alloc.lotId}. Required: ${alloc.quantityKg} kg, Available: ${currentLot?.availableWeightKg || 0} kg.`);
                    }
                }
                const count = await tx.roastingJob.count();
                const jobNo = `RJ-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
                const job = await tx.roastingJob.create({
                    data: {
                        jobNo,
                        orderId,
                        greenHandoverId: verifiedOrderHandoverId,
                        assignedRoasterId,
                        originId,
                        lotId: rawLots[0].lotId,
                        machineId: data.machineId || null,
                        roastLevel: data.roastLevel,
                        targetWeightKg,
                        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
                        status: 'SCHEDULED',
                        notes: data.notes || null,
                    },
                    include: {
                        coffee_origins: true,
                        machines: { select: { id: true, name: true, model: true } },
                        users: { select: { id: true, name: true } },
                    },
                });
                for (let i = 0; i < rawLots.length; i++) {
                    await tx.roastingJobLot.create({
                        data: {
                            roastingJobId: job.id,
                            inventoryLotId: rawLots[i].lotId,
                            quantityKg: rawLots[i].quantityKg,
                            sequence: i + 1,
                        },
                    });
                }
                const createdJob = await tx.roastingJob.findUnique({
                    where: { id: job.id },
                    include: {
                        coffee_origins: true,
                        machines: true,
                        users: { select: { id: true, name: true, email: true } },
                        roasting_job_lots: {
                            include: {
                                inventory_lots: {
                                    include: { coffee_origins: true, warehouses: true },
                                },
                            },
                            orderBy: { sequence: 'asc' },
                        },
                    },
                });
                return createdJob;
            }, { timeout: 25000 });
        }
        const count = await this.prisma.roastingJob.count();
        const jobNo = `RJ-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
        const createdNoLotJob = await this.prisma.roastingJob.create({
            data: {
                jobNo,
                orderId,
                greenHandoverId: verifiedOrderHandoverId,
                assignedRoasterId,
                originId,
                lotId: data.lotId || '',
                machineId: data.machineId || null,
                roastLevel: data.roastLevel,
                targetWeightKg,
                scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
                status: 'SCHEDULED',
                notes: data.notes || null,
            },
            include: {
                coffee_origins: true,
                machines: { select: { name: true } },
                users: { select: { name: true } },
            },
        });
        if (this.notifications) {
            await this.notifications.notifyRolesIdempotent({
                roles: [client_1.UserRole.HEAD_ROASTER],
                type: 'ORDER',
                title: `New Roasting Job Scheduled — ${createdNoLotJob.jobNo}`,
                message: `${origin.name} (${data.roastLevel}) · ${targetWeightKg} kg scheduled. Assign green coffee lots before starting.`,
                entityType: 'ROASTING_JOB',
                entityId: createdNoLotJob.id,
            }).catch(() => { });
        }
        return createdNoLotJob;
    }
    async startBatch(jobId, data) {
        const job = await this.findOne(jobId);
        if (job.status === 'COMPLETED' || job.status === 'CANCELLED') {
            throw new common_1.BadRequestException(`Cannot start batch for a ${job.status} roasting job.`);
        }
        if (job.greenHandoverId && !job.orderId) {
            const handover = job.green_handover;
            if (!handover || !['VERIFIED', 'RESOLVED'].includes(handover.status)) {
                throw new common_1.BadRequestException(`Cannot start reserve roasting job ${job.jobNo}: green coffee handover ${handover?.handoverNo || job.greenHandoverId} is in status "${handover?.status || 'MISSING'}" and must be VERIFIED or RESOLVED first.`);
            }
        }
        if (job.orderId) {
            const ord = job.orders;
            if (!ord || !['APPROVED', 'CONFIRMED', 'IN_PRODUCTION'].includes(ord.status)) {
                throw new common_1.BadRequestException(`Cannot start roasting: linked order ${ord?.orderNo || job.orderId} is in status "${ord?.status || 'UNKNOWN'}".`);
            }
            const handover = job.green_handover;
            if (!handover) {
                const latestOrderHandover = (ord.green_coffee_handovers || []).find((h) => h.originId === job.originId && h.roastLevel === job.roastLevel);
                if (!latestOrderHandover) {
                    throw new common_1.BadRequestException(`Cannot start roasting for ${ord.orderNo} before Storekeeper prepares, weighs, and dispatches green coffee.`);
                }
                if (latestOrderHandover.status === 'DISPATCHED') {
                    throw new common_1.BadRequestException(`Cannot start roasting for ${ord.orderNo}: handover ${latestOrderHandover.handoverNo} is awaiting Head Roaster independent weighing & verification.`);
                }
                if (latestOrderHandover.status === 'DISCREPANCY') {
                    throw new common_1.BadRequestException(`Cannot start roasting for ${ord.orderNo}: weight discrepancy on ${latestOrderHandover.handoverNo} remains unresolved.`);
                }
                throw new common_1.BadRequestException(`Cannot start roasting for ${ord.orderNo}: no verified green coffee handover is linked (latest status: ${latestOrderHandover.status}).`);
            }
            if (!['VERIFIED', 'RESOLVED'].includes(handover.status)) {
                throw new common_1.BadRequestException(`Cannot start roasting for ${ord.orderNo}: green coffee handover ${handover.handoverNo} is in status "${handover.status}" and must be VERIFIED or RESOLVED first.`);
            }
        }
        const activeBatch = job.roasting_batches?.find((b) => b.status === 'IN_PROGRESS');
        if (activeBatch) {
            throw new common_1.ConflictException(`Roasting job ${job.jobNo} already has an active batch (${activeBatch.batchNo}) in progress.`);
        }
        const allocatedLots = job.roasting_job_lots || [];
        if (allocatedLots.length === 0) {
            throw new common_1.BadRequestException(`Cannot start batch for ${job.jobNo}: no QC-approved green coffee lots have been assigned yet.`);
        }
        const totalAllocatedKg = allocatedLots.reduce((sum, jl) => sum + Number(jl.quantityKg || 0), 0);
        const greenInputKg = Number(data.greenInputKg || job.targetWeightKg);
        if (!Number.isFinite(greenInputKg) || greenInputKg <= 0) {
            throw new common_1.BadRequestException('Green coffee input quantity must be greater than zero.');
        }
        if (greenInputKg > totalAllocatedKg + 0.05) {
            throw new common_1.BadRequestException(`Green coffee input (${greenInputKg} kg) cannot exceed reserved lot allocation (${totalAllocatedKg.toFixed(2)} kg).`);
        }
        const year = new Date().getFullYear();
        const prefix = `RB-${year}-`;
        const lastBatch = await this.prisma.roastingBatch.findFirst({
            where: { batchNo: { startsWith: prefix } },
            orderBy: { batchNo: 'desc' },
            select: { batchNo: true },
        });
        const lastSeq = lastBatch ? parseInt(lastBatch.batchNo.replace(prefix, ''), 10) || 0 : 0;
        const batchNo = `${prefix}${String(lastSeq + 1).padStart(3, '0')}`;
        return this.prisma.$transaction(async (tx) => {
            await tx.roastingJob.update({
                where: { id: jobId },
                data: { status: 'IN_PROGRESS' },
            });
            if (job.orderId) {
                const orderTransition = await tx.order.updateMany({
                    where: { id: job.orderId, status: 'APPROVED' },
                    data: { status: 'IN_PRODUCTION' },
                });
                if (orderTransition.count > 0 &&
                    typeof tx.order.findUnique === 'function' &&
                    this.notifications?.notifyCustomerByCustomerId) {
                    const ord = await tx.order.findUnique({
                        where: { id: job.orderId },
                        select: { id: true, orderNo: true, customerId: true },
                    });
                    if (ord) {
                        await this.notifications.notifyCustomerByCustomerId({
                            customerId: ord.customerId,
                            type: 'ORDER',
                            priority: 'MEDIUM',
                            actionRequired: false,
                            category: 'PRODUCTION',
                            dedupeKey: `cust-order-in-production-${ord.id}`,
                            title: `Roasting Started — ${ord.orderNo}`,
                            message: `Your coffee order ${ord.orderNo} has entered roasting production.`,
                            entityType: 'Order',
                            entityId: ord.id,
                            tx,
                        });
                    }
                }
            }
            return tx.roastingBatch.create({
                data: {
                    batchNo,
                    roastingJobId: jobId,
                    roastLevel: (data.roastLevel || job.roastLevel),
                    greenInputKg,
                    temperature: data.temperature || null,
                    durationMinutes: data.durationMinutes || null,
                    status: 'IN_PROGRESS',
                    notes: data.notes || null,
                    startedAt: new Date(),
                },
                include: {
                    roasting_jobs: {
                        include: {
                            coffee_origins: true,
                            machines: true,
                        },
                    },
                },
            });
        }, { timeout: 25000 });
    }
    async completeBatch(batchId, body) {
        const batch = await this.prisma.roastingBatch.findUnique({
            where: { id: batchId },
            include: {
                output_lot: { include: { warehouses: true } },
                roasting_jobs: {
                    include: {
                        roasting_job_lots: {
                            include: {
                                inventory_lots: {
                                    include: {
                                        coffee_origins: true,
                                    },
                                },
                            },
                            orderBy: { sequence: 'asc' },
                        },
                        coffee_origins: true,
                    },
                },
            },
        });
        if (!batch)
            throw new common_1.NotFoundException('Roasting batch not found');
        if (batch.status === 'CANCELLED') {
            throw new common_1.BadRequestException('Cannot complete a cancelled roasting batch.');
        }
        if (batch.status === 'COMPLETED') {
            if (!batch.outputLotId || !batch.output_lot) {
                throw new common_1.ConflictException(`Batch ${batch.batchNo} is marked COMPLETED but has no linked roasted output lot. Please reconcile before retrying.`);
            }
            return this.buildCompletedBatchPayload(batch, batch.output_lot, [], false, undefined, true);
        }
        const roastedOutputKg = Number(body.roastedOutputKg);
        if (!Number.isFinite(roastedOutputKg) || roastedOutputKg <= 0) {
            throw new common_1.BadRequestException('Roasted output weight must be a positive number.');
        }
        if (roastedOutputKg > batch.greenInputKg) {
            throw new common_1.BadRequestException(`Roasted output weight (${roastedOutputKg} kg) cannot exceed green coffee input weight (${batch.greenInputKg} kg). Roasting inherently results in moisture loss.`);
        }
        const roastLossKg = Number((batch.greenInputKg - roastedOutputKg).toFixed(2));
        const yieldPercent = Number(((roastedOutputKg / batch.greenInputKg) * 100).toFixed(2));
        const lossPercent = Number(((roastLossKg / batch.greenInputKg) * 100).toFixed(2));
        const yieldStandard = await this.prisma.roastYieldStandard.findUnique({
            where: { roastLevel: batch.roastLevel },
        });
        const isAbnormalLoss = yieldStandard && yieldPercent < yieldStandard.minYieldPct;
        if (isAbnormalLoss) {
            console.warn(`[ABNORMAL LOSS] Batch ${batch.batchNo}: ${yieldPercent}% yield is below minimum ${yieldStandard.minYieldPct}% for ${batch.roastLevel} roast.`);
        }
        let targetWarehouseId = body.warehouseId;
        if (!targetWarehouseId) {
            const roastedWh = await this.prisma.warehouse.findFirst({
                where: {
                    OR: [
                        { type: 'ROASTED_COFFEE' },
                        { code: 'WH-ROASTED' },
                    ],
                },
            });
            targetWarehouseId = roastedWh?.id;
        }
        if (!targetWarehouseId) {
            const anyWh = await this.prisma.warehouse.findFirst();
            targetWarehouseId = anyWh?.id;
        }
        if (!targetWarehouseId) {
            throw new common_1.BadRequestException('No suitable warehouse found for roasted coffee output registration.');
        }
        const result = await this.prisma.$transaction(async (tx) => {
            const statusUpdate = await tx.roastingBatch.updateMany({
                where: {
                    id: batchId,
                    status: { not: 'COMPLETED' },
                },
                data: {
                    status: 'COMPLETED',
                    completedAt: new Date(),
                    roastedOutputKg,
                    yieldPercent,
                    temperature: body.temperature ?? batch.temperature,
                    durationMinutes: body.durationMinutes ?? batch.durationMinutes,
                    notes: body.notes || batch.notes,
                },
            });
            if (statusUpdate.count === 0) {
                const concurrentBatch = await tx.roastingBatch.findUnique({
                    where: { id: batchId },
                    include: {
                        output_lot: { include: { warehouses: true } },
                        roasting_jobs: { include: { coffee_origins: true } },
                    },
                });
                if (concurrentBatch?.status === 'COMPLETED' && concurrentBatch.output_lot) {
                    return {
                        alreadyCompleted: true,
                        linkedOrderInfo: null,
                        batchInfo: null,
                        payload: this.buildCompletedBatchPayload(concurrentBatch, concurrentBatch.output_lot, [], false, undefined, true),
                    };
                }
                throw new common_1.ConflictException(`Batch ${batch.batchNo} has already been completed or modified by another request.`);
            }
            const jobLots = batch.roasting_jobs.roasting_job_lots;
            if (!jobLots || jobLots.length === 0) {
                throw new common_1.BadRequestException('No inventory lots assigned to this roasting job. Please assign green coffee lots first.');
            }
            let remainingToDeduct = batch.greenInputKg;
            const deductionDetails = [];
            for (const jobLot of jobLots) {
                if (remainingToDeduct <= 0)
                    break;
                const lot = jobLot.inventory_lots;
                const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg, lot.reservedWeightKg);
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
                            reference: `Roasting Batch: ${batch.batchNo}`,
                            notes: `Green coffee consumed in roasting. Origin: ${lot.coffee_origins.name}, Roast: ${batch.roastLevel}, Loss: ${roastLossKg} kg (${lossPercent}%)`,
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
                throw new common_1.BadRequestException(`Insufficient reserved green coffee inventory. Still need ${remainingToDeduct.toFixed(2)} kg. Verify job allocation.`);
            }
            const jobCustomerTarget = Number(batch.roasting_jobs.customerTargetKg || 0);
            const jobReserveTarget = Number(batch.roasting_jobs.reserveTargetKg || 0);
            const effectiveCustomerTarget = jobCustomerTarget > 0
                ? jobCustomerTarget
                : batch.roasting_jobs.orderId
                    ? Math.max(0, Number(batch.roasting_jobs.targetWeightKg || roastedOutputKg) - jobReserveTarget)
                    : 0;
            const customerProducedKg = Number(Math.min(roastedOutputKg, effectiveCustomerTarget).toFixed(2));
            const reserveProducedKg = Number(Math.max(0, roastedOutputKg - customerProducedKg).toFixed(2));
            const lotPrefix = `LOT-${new Date().getFullYear()}-`;
            const lastLot = typeof tx.inventoryLot.findFirst === 'function'
                ? await tx.inventoryLot.findFirst({
                    where: { lotNo: { startsWith: lotPrefix } },
                    orderBy: { lotNo: 'desc' },
                    select: { lotNo: true },
                })
                : null;
            const lastLotSeq = lastLot?.lotNo
                ? parseInt(lastLot.lotNo.replace(lotPrefix, ''), 10) || 0
                : typeof tx.inventoryLot.count === 'function'
                    ? await tx.inventoryLot.count()
                    : 0;
            const outputLotNo = `${lotPrefix}${String(lastLotSeq + 1).padStart(4, '0')}`;
            const inputGrades = jobLots.map((jl) => jl.inventory_lots.grade).filter(Boolean);
            const lowestGrade = this.determineLowestGrade(inputGrades);
            const outputLot = await tx.inventoryLot.create({
                data: {
                    lotNo: outputLotNo,
                    originId: batch.roasting_jobs.originId,
                    warehouseId: targetWarehouseId,
                    type: 'ROASTED',
                    roastLevel: batch.roastLevel,
                    grade: lowestGrade,
                    totalWeightKg: roastedOutputKg,
                    availableWeightKg: 0,
                    reservedWeightKg: 0,
                    isActive: true,
                    isReserveStock: false,
                    reserveAllocatedKg: 0,
                    custodyStatus: 'ROASTED_WITH_ROASTER',
                    notes: `Roasted from batch ${batch.batchNo}. Input: ${batch.greenInputKg} kg, Output: ${roastedOutputKg} kg (Planned Customer: ${customerProducedKg} kg, Reserve: ${reserveProducedKg} kg), Yield: ${yieldPercent}%, Loss: ${roastLossKg} kg (${lossPercent}%). Source green lots: ${deductionDetails.map((d) => d.lotNo).join(', ')}`,
                },
            });
            await tx.inventoryLedger.create({
                data: {
                    lotId: outputLot.id,
                    type: 'IN',
                    quantity: roastedOutputKg,
                    balanceAfter: roastedOutputKg,
                    reference: `Roasting Batch: ${batch.batchNo}`,
                    notes: `Roasted coffee produced. Green input: ${batch.greenInputKg} kg, Customer: ${customerProducedKg} kg, Reserve: ${reserveProducedKg} kg, Yield: ${yieldPercent}%, Loss: ${roastLossKg} kg`,
                },
            });
            const updatedBatch = await tx.roastingBatch.update({
                where: { id: batchId },
                data: { outputLotId: outputLot.id },
                include: {
                    output_lot: { include: { warehouses: true } },
                    roasting_jobs: { include: { coffee_origins: true } },
                },
            });
            await tx.roastingJob.update({
                where: { id: batch.roastingJobId },
                data: {
                    status: 'COMPLETED',
                    customerProducedKg,
                    reserveProducedKg,
                },
            });
            let linkedOrderInfo = null;
            if (batch.roasting_jobs.orderId) {
                const linkedOrder = await tx.order.findUnique({
                    where: { id: batch.roasting_jobs.orderId },
                    include: { order_line_items: true },
                });
                if (linkedOrder) {
                    const matchingLine = linkedOrder.order_line_items.find((li) => li.originId === batch.roasting_jobs.originId &&
                        li.roastLevel === batch.roastLevel &&
                        li.productForm !== 'RAW');
                    let remainingShortfallKg = 0;
                    if (matchingLine) {
                        const reqProd = matchingLine.productionRequiredKg > 0
                            ? matchingLine.productionRequiredKg
                            : Math.max(0, matchingLine.weightKg - Number(matchingLine.reservedFromStockKg || 0));
                        remainingShortfallKg = Math.max(0, Number((reqProd - customerProducedKg).toFixed(2)));
                    }
                    if (remainingShortfallKg <= 0.05) {
                        await this.notifications?.resolveActionableNotifications('Order', linkedOrder.id, tx);
                    }
                    linkedOrderInfo = {
                        orderId: linkedOrder.id,
                        orderNo: linkedOrder.orderNo,
                        isUrgent: Boolean(linkedOrder.isUrgent),
                        remainingShortfallKg,
                    };
                }
            }
            if (isAbnormalLoss && yieldStandard) {
                const managers = await tx.user.findMany({
                    where: {
                        role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'HEAD_ROASTER'] },
                        status: 'ACTIVE',
                    },
                    select: { id: true },
                });
                for (const manager of managers) {
                    await tx.notification.create({
                        data: {
                            userId: manager.id,
                            type: 'STOCK_ALERT',
                            priority: 'HIGH',
                            actionRequired: true,
                            category: 'PRODUCTION',
                            dedupeKey: `roast-loss-${batchId}`,
                            title: 'Abnormal Roasting Loss Detected',
                            message: `Batch ${batch.batchNo} yield ${yieldPercent.toFixed(2)}% is below minimum ${yieldStandard.minYieldPct}% for ${batch.roastLevel} roast. Loss: ${lossPercent.toFixed(2)}%.`,
                            entityType: 'ROASTING_BATCH',
                            entityId: batchId,
                        },
                    });
                }
            }
            return {
                alreadyCompleted: false,
                linkedOrderInfo,
                batchInfo: {
                    batchNo: batch.batchNo,
                    greenInputKg: batch.greenInputKg,
                    roastLevel: batch.roastLevel,
                    originName: batch.roasting_jobs.coffee_origins.name,
                },
                payload: this.buildCompletedBatchPayload(updatedBatch, outputLot, deductionDetails, Boolean(isAbnormalLoss), yieldStandard?.expectedYieldPct, false),
            };
        }, { maxWait: 10000, timeout: 45000 });
        const notifications = this.notifications;
        if (notifications && !result.alreadyCompleted && result.batchInfo) {
            const { linkedOrderInfo, batchInfo } = result;
            const notificationTasks = [
                notifications.notifyRolesIdempotent({
                    roles: [client_1.UserRole.HEAD_ROASTER],
                    type: 'GENERAL',
                    actionRequired: true,
                    category: 'PRODUCTION',
                    dedupeKey: `roast-send-handover-${batchId}`,
                    title: `Roasting Batch Completed — ${batchInfo.batchNo} (Send to Storekeeper)`,
                    message: `${batchInfo.originName} (${batchInfo.roastLevel}): ${batchInfo.greenInputKg} kg green → ${roastedOutputKg} kg roasted (${yieldPercent}% yield, Lot ${result.payload.outputLot.lotNo}). Weigh and send roasted coffee to Storekeeper.`,
                    entityType: 'ROASTING_BATCH',
                    entityId: batchId,
                }).catch(() => { }),
            ];
            if (linkedOrderInfo && linkedOrderInfo.remainingShortfallKg > 0.05) {
                notificationTasks.push(notifications.notifyManagersEvent({
                    type: 'STOCK_ALERT',
                    priority: 'HIGH',
                    actionRequired: true,
                    category: 'PRODUCTION',
                    dedupeKey: `roast-shortfall-${linkedOrderInfo.orderId}-${batchId}`,
                    title: `Production Output Shortfall — ${linkedOrderInfo.orderNo}`,
                    message: `Batch ${batchInfo.batchNo} produced ${roastedOutputKg} kg, leaving ${linkedOrderInfo.remainingShortfallKg} kg remaining production demand on ${linkedOrderInfo.orderNo}.`,
                    entityType: 'Order',
                    entityId: linkedOrderInfo.orderId,
                }).catch(() => { }));
            }
            const jobReserveTarget = Number(batch.roasting_jobs.reserveTargetKg || 0);
            if (!linkedOrderInfo && jobReserveTarget > 0) {
                const reserveShortfall = Math.max(0, Number((jobReserveTarget - roastedOutputKg).toFixed(2)));
                notificationTasks.push(notifications.notifyRolesIdempotent({
                    roles: [client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER],
                    type: reserveShortfall > 0.05 ? 'STOCK_ALERT' : 'GENERAL',
                    priority: reserveShortfall > 0.05 ? 'HIGH' : 'MEDIUM',
                    actionRequired: reserveShortfall > 0.05,
                    category: 'INVENTORY',
                    dedupeKey: `reserve-roast-done-${batchId}`,
                    title: reserveShortfall > 0.05
                        ? `Reserve Replenishment Partial — ${batchInfo.originName} (${reserveShortfall} kg shortfall)`
                        : `Reserve Replenishment Completed — ${batchInfo.originName} (+${roastedOutputKg} kg)`,
                    message: reserveShortfall > 0.05
                        ? `Batch ${batchInfo.batchNo} produced ${roastedOutputKg} kg against ${jobReserveTarget} kg reserve target for ${batchInfo.originName} (${batchInfo.roastLevel}). Remaining shortfall: ${reserveShortfall} kg.`
                        : `Batch ${batchInfo.batchNo} produced ${roastedOutputKg} kg of ${batchInfo.originName} (${batchInfo.roastLevel}) into Lot ${result.payload.outputLot.lotNo} for fresh roasted reserve.`,
                    entityType: 'INVENTORYLOT',
                    entityId: result.payload.outputLot.id,
                }).catch(() => { }));
            }
            const dispatchPromise = Promise.allSettled(notificationTasks);
            let timer;
            await Promise.race([
                dispatchPromise,
                new Promise((resolve) => {
                    timer = setTimeout(resolve, 1500);
                    if (typeof timer.unref === 'function')
                        timer.unref();
                }),
            ]);
            if (timer)
                clearTimeout(timer);
        }
        return result.payload;
    }
    buildCompletedBatchPayload(batch, outputLot, deductionDetails, isAbnormalLoss, expectedYield, alreadyCompleted) {
        const greenInputKg = Number(batch.greenInputKg || 0);
        const roastedOutputKg = Number(batch.roastedOutputKg ?? outputLot.totalWeightKg ?? 0);
        const roastLossKg = Number((greenInputKg - roastedOutputKg).toFixed(2));
        const yieldPercent = batch.yieldPercent != null
            ? Number(batch.yieldPercent)
            : greenInputKg > 0
                ? Number(((roastedOutputKg / greenInputKg) * 100).toFixed(2))
                : 0;
        const lossPercent = greenInputKg > 0 ? Number(((roastLossKg / greenInputKg) * 100).toFixed(2)) : 0;
        return {
            success: true,
            alreadyCompleted,
            batch,
            yieldPercent: Math.round(yieldPercent * 10) / 10,
            roastLossKg,
            lossPercent,
            greenInputKg,
            roastedOutputKg,
            outputLot: {
                id: outputLot.id,
                lotNo: outputLot.lotNo,
                weightKg: Number(outputLot.totalWeightKg ?? roastedOutputKg),
                roastLevel: batch.roastLevel,
                origin: batch.roasting_jobs?.coffee_origins?.name,
            },
            deductionDetails,
            isAbnormalLoss,
            expectedYield,
            message: alreadyCompleted
                ? `Batch ${batch.batchNo} was already completed (${roastedOutputKg} kg roasted stock registered in ${outputLot.lotNo}).`
                : isAbnormalLoss
                    ? 'Batch completed with abnormal loss. Manager notification sent.'
                    : 'Batch completed successfully and registered in roasted inventory.',
        };
    }
    async assignLotsToJob(jobId, lots) {
        const job = await this.prisma.roastingJob.findUnique({
            where: { id: jobId },
            include: { coffee_origins: true, inventory_lots: true },
        });
        if (!job)
            throw new common_1.NotFoundException('Roasting job not found');
        if (job.status !== 'SCHEDULED' && job.status !== 'PENDING') {
            throw new common_1.BadRequestException('Can only assign lots to scheduled/pending jobs');
        }
        const lotDetails = await this.prisma.inventoryLot.findMany({
            where: { id: { in: lots.map((l) => l.lotId) } },
            include: { coffee_origins: true, receiving_records: true },
        });
        if (lotDetails.length !== lots.length) {
            throw new common_1.BadRequestException('One or more lot IDs are invalid');
        }
        const nonGreenLots = lotDetails.filter((l) => l.type !== 'GREEN');
        if (nonGreenLots.length > 0) {
            throw new common_1.BadRequestException(`Cannot use non-green coffee lots: ${nonGreenLots.map((l) => l.lotNo).join(', ')}`);
        }
        const wrongOriginLots = lotDetails.filter((l) => l.originId !== job.originId);
        if (wrongOriginLots.length > 0) {
            throw new common_1.BadRequestException(`All lots must be from origin: ${job.coffee_origins.name}. Invalid lots: ${wrongOriginLots.map((l) => `${l.lotNo} (${l.coffee_origins?.name})`).join(', ')}`);
        }
        const unaccepted = lotDetails.filter((l) => l.receiving_records && l.receiving_records.status !== 'ACCEPTED');
        if (unaccepted.length > 0) {
            throw new common_1.BadRequestException(`Cannot allocate unaccepted coffee lots: ${unaccepted.map((l) => l.lotNo).join(', ')}`);
        }
        return this.prisma.$transaction(async (tx) => {
            const existingAssignments = await tx.roastingJobLot.findMany({
                where: { roastingJobId: jobId },
            });
            if (existingAssignments.length > 0) {
                for (const assignment of existingAssignments) {
                    await tx.inventoryLot.update({
                        where: { id: assignment.inventoryLotId },
                        data: {
                            availableWeightKg: { increment: assignment.quantityKg },
                            reservedWeightKg: { decrement: assignment.quantityKg },
                        },
                    });
                }
                await tx.roastingJobLot.deleteMany({ where: { roastingJobId: jobId } });
            }
            const createdLots = [];
            for (let i = 0; i < lots.length; i++) {
                const reservationResult = await tx.inventoryLot.updateMany({
                    where: {
                        id: lots[i].lotId,
                        availableWeightKg: { gte: lots[i].quantityKg },
                    },
                    data: {
                        availableWeightKg: { decrement: lots[i].quantityKg },
                        reservedWeightKg: { increment: lots[i].quantityKg },
                    },
                });
                if (reservationResult.count === 0) {
                    const currentLot = await tx.inventoryLot.findUnique({
                        where: { id: lots[i].lotId },
                        select: { lotNo: true, availableWeightKg: true, reservedWeightKg: true },
                    });
                    throw new common_1.BadRequestException(`Insufficient available inventory in lot ${currentLot?.lotNo || lots[i].lotId}. Required: ${lots[i].quantityKg} kg, Available: ${currentLot?.availableWeightKg || 0} kg.`);
                }
                const created = await tx.roastingJobLot.create({
                    data: {
                        roastingJobId: jobId,
                        inventoryLotId: lots[i].lotId,
                        quantityKg: lots[i].quantityKg,
                        sequence: i + 1,
                    },
                    include: {
                        inventory_lots: { include: { coffee_origins: true } },
                    },
                });
                createdLots.push(created);
            }
            return {
                success: true,
                message: 'Lots assigned and reserved successfully',
                assignedLots: createdLots.map((cl) => ({
                    lotNo: cl.inventory_lots.lotNo,
                    quantityKg: cl.quantityKg,
                    available: cl.inventory_lots.availableWeightKg,
                    origin: cl.inventory_lots.coffee_origins.name,
                    sequence: cl.sequence,
                })),
                totalQuantity: lots.reduce((sum, l) => sum + l.quantityKg, 0),
            };
        }, { timeout: 25000 });
    }
    async cancelRoastingJob(jobId, cancelledById, reason) {
        const roundKg = (v) => Number(Number(v || 0).toFixed(2));
        const cleanReason = reason?.trim() || 'Cancelled from roasting queue';
        const job = await this.prisma.roastingJob.findUnique({
            where: { id: jobId },
            include: {
                roasting_job_lots: { include: { inventory_lots: true } },
                roasting_batches: true,
                coffee_origins: { select: { id: true, name: true } },
                orders: { select: { id: true, orderNo: true } },
                green_handover: {
                    select: {
                        id: true,
                        handoverNo: true,
                        status: true,
                        storekeeperId: true,
                        orderId: true,
                        reserveTargetRoastedKg: true,
                    },
                },
            },
        });
        if (!job)
            throw new common_1.NotFoundException('Roasting job not found');
        if (job.status === 'COMPLETED') {
            throw new common_1.BadRequestException('Cannot cancel a completed roasting job.');
        }
        if (job.status === 'CANCELLED') {
            throw new common_1.BadRequestException(`Roasting job ${job.jobNo} has already been cancelled.`);
        }
        if (job.roasting_batches.some((b) => b.status === 'IN_PROGRESS' || b.status === 'COMPLETED')) {
            throw new common_1.BadRequestException('Cannot cancel a roasting job after a roasting batch has started or completed.');
        }
        const txResult = await this.prisma.$transaction(async (tx) => {
            const statusUpdate = await tx.roastingJob.updateMany({
                where: {
                    id: jobId,
                    status: { notIn: ['CANCELLED', 'COMPLETED'] },
                },
                data: {
                    status: 'CANCELLED',
                    notes: `${job.notes ? `${job.notes}\n` : ''}[CANCELLED ${new Date().toISOString()}] ${cleanReason}`,
                },
            });
            if (statusUpdate.count === 0) {
                const currentJob = await tx.roastingJob.findUnique({
                    where: { id: jobId },
                    select: { status: true, jobNo: true },
                });
                if (currentJob?.status === 'CANCELLED') {
                    throw new common_1.BadRequestException(`Roasting job ${job.jobNo} has already been cancelled.`);
                }
                throw new common_1.BadRequestException('Cannot cancel roasting job in its current state.');
            }
            let totalReleasedKg = 0;
            const releasedLots = [];
            for (const assignment of job.roasting_job_lots) {
                const liveLot = await tx.inventoryLot.findUnique({
                    where: { id: assignment.inventoryLotId },
                    select: { id: true, lotNo: true, totalWeightKg: true, availableWeightKg: true, reservedWeightKg: true },
                });
                if (!liveLot)
                    continue;
                const currentReserved = Math.max(0, Number(liveLot.reservedWeightKg || 0));
                const currentAvailable = Math.max(0, Number(liveLot.availableWeightKg || 0));
                const totalPhysical = Math.max(0, Number(liveLot.totalWeightKg || 0));
                const maxReleasableFromPhysical = Math.max(0, roundKg(totalPhysical - currentAvailable));
                const releaseQty = roundKg(Math.min(Number(assignment.quantityKg || 0), currentReserved, maxReleasableFromPhysical));
                const newReserved = roundKg(Math.max(0, currentReserved - releaseQty));
                const newAvailable = roundKg(Math.min(totalPhysical, currentAvailable + releaseQty));
                await tx.inventoryLot.update({
                    where: { id: liveLot.id },
                    data: {
                        availableWeightKg: newAvailable,
                        reservedWeightKg: newReserved,
                    },
                });
                if (releaseQty > 0) {
                    totalReleasedKg = roundKg(totalReleasedKg + releaseQty);
                    releasedLots.push({ lotId: liveLot.id, lotNo: liveLot.lotNo, releasedKg: releaseQty });
                    await tx.inventoryLedger.create({
                        data: {
                            lotId: liveLot.id,
                            type: 'ADJUSTMENT',
                            quantity: releaseQty,
                            balanceAfter: totalPhysical,
                            reference: `Roasting Cancel: ${job.jobNo}`,
                            notes: `Released ${releaseQty.toFixed(2)} kg reserved green coffee back to available stock on cancellation of ${job.jobNo}${job.green_handover ? ` (Handover ${job.green_handover.handoverNo})` : ''}. Reason: ${cleanReason}`,
                        },
                    });
                }
            }
            await tx.roastingJobLot.deleteMany({ where: { roastingJobId: jobId } });
            if (job.greenHandoverId && job.green_handover && job.green_handover.status !== client_1.GreenHandoverStatus.CANCELLED) {
                await tx.greenCoffeeHandover.update({
                    where: { id: job.greenHandoverId },
                    data: {
                        status: client_1.GreenHandoverStatus.CANCELLED,
                        resolutionOutcome: 'CANCELLED_BY_ROASTER',
                        resolvedById: cancelledById || null,
                        resolvedAt: new Date(),
                        resolutionNotes: `Cancelled at roasting (${job.jobNo}): ${cleanReason}. ${totalReleasedKg.toFixed(2)} kg green coffee released to Storekeeper.`,
                    },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId: cancelledById || null,
                    action: 'UPDATE',
                    entityType: 'RoastingJob',
                    entityId: job.id,
                    entityNo: job.jobNo,
                    oldValues: {
                        status: job.status,
                        handoverNo: job.green_handover?.handoverNo || null,
                        handoverStatus: job.green_handover?.status || null,
                    },
                    newValues: {
                        status: 'CANCELLED',
                        handoverStatus: job.greenHandoverId ? 'CANCELLED' : null,
                        releasedQuantityKg: totalReleasedKg,
                        releasedLots,
                        reason: cleanReason,
                    },
                    notes: `Roasting job ${job.jobNo} cancelled (${cleanReason}). Released ${totalReleasedKg.toFixed(2)} kg green coffee.`,
                },
            });
            const cancelledJob = await tx.roastingJob.findUnique({
                where: { id: jobId },
                include: { coffee_origins: true },
            });
            return {
                cancelledJob: cancelledJob,
                totalReleasedKg,
                releasedLots,
            };
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 25000 });
        if (this.notifications) {
            await this.notifications.resolveActionableNotifications('ROASTING_JOB', job.id).catch(() => { });
            if (job.greenHandoverId) {
                await this.notifications.resolveActionableNotifications('GREEN_HANDOVER', job.greenHandoverId).catch(() => { });
            }
            const originName = job.coffee_origins?.name || txResult.cancelledJob.coffee_origins?.name || 'Coffee';
            const handoverRef = job.green_handover?.handoverNo ? `Handover ${job.green_handover.handoverNo} / ` : '';
            const targetContext = job.orders?.orderNo
                ? `Order ${job.orders.orderNo}`
                : 'Standalone Reserve Replenishment';
            const lotSummary = txResult.releasedLots.map((l) => `${l.lotNo} (${l.releasedKg.toFixed(2)} kg)`).join(', ');
            await this.notifications
                .notifyRolesIdempotent({
                roles: [client_1.UserRole.STORE_KEEPER],
                type: 'ORDER',
                priority: 'HIGH',
                actionRequired: true,
                category: 'PRODUCTION',
                dedupeKey: `roast-cancelled-sk-${job.id}`,
                title: `Roasting Cancelled — Green Coffee Returned (${originName})`,
                message: `${handoverRef}Roasting Job ${job.jobNo} for ${targetContext} (${originName}, ${job.roastLevel}) was cancelled. ${txResult.totalReleasedKg.toFixed(2)} kg green coffee${lotSummary ? ` [${lotSummary}]` : ''} released back to available stock. Reason: ${cleanReason}. Open Green Prep & Handover to prepare and resend.`,
                entityType: !job.orderId ? 'GREEN_HANDOVER_RESERVE' : 'GREEN_HANDOVER',
                entityId: job.orderId || job.greenHandoverId || job.id,
            })
                .catch(() => { });
            await this.notifications
                .notifyRolesIdempotent({
                roles: [client_1.UserRole.INVENTORY_MANAGER],
                type: 'GENERAL',
                priority: 'MEDIUM',
                actionRequired: false,
                category: 'INVENTORY',
                dedupeKey: `roast-cancelled-inv-${job.id}`,
                title: `Roasting Cancelled & Green Stock Restored — ${job.jobNo}`,
                message: `${txResult.totalReleasedKg.toFixed(2)} kg of ${originName} green coffee released back to available stock (${targetContext}). Reason: ${cleanReason}.`,
                entityType: 'INVENTORYLOT',
                entityId: job.lotId,
            })
                .catch(() => { });
        }
        return {
            success: true,
            message: `Roasting job ${job.jobNo} cancelled and ${txResult.totalReleasedKg.toFixed(2)} kg green coffee restored to available inventory.`,
            job: {
                id: txResult.cancelledJob.id,
                jobNo: txResult.cancelledJob.jobNo,
                origin: txResult.cancelledJob.coffee_origins.name,
                status: txResult.cancelledJob.status,
            },
            handoverStatus: job.greenHandoverId ? 'CANCELLED' : null,
            releasedQuantityKg: txResult.totalReleasedKg,
            releasedLots: txResult.releasedLots,
        };
    }
    async getRoasterDashboard() {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const [stats, orderQueue, activeBatches, scheduledJobs, recentCompletedBatches, eligibleGreenLots, roastedLots, machines, yieldStandards, pendingPackingJobs, pendingHandovers, discrepancyHandovers,] = await Promise.all([
            this.getStats(),
            this.getApprovedOrderQueue(),
            this.prisma.roastingBatch.findMany({
                where: { status: 'IN_PROGRESS' },
                orderBy: { startedAt: 'asc' },
                include: {
                    roasting_jobs: {
                        include: {
                            coffee_origins: { select: { id: true, name: true, code: true } },
                            machines: { select: { id: true, name: true, machineId: true, status: true } },
                            orders: { select: { id: true, orderNo: true, isUrgent: true, priority: true, customers: { select: { name: true } } } },
                            green_handover: {
                                select: {
                                    id: true,
                                    handoverNo: true,
                                    status: true,
                                    dispatchedWeightKg: true,
                                    receivedWeightKg: true,
                                    authorizedWeightKg: true,
                                    storekeeper: { select: { name: true } },
                                },
                            },
                            roasting_job_lots: {
                                include: { inventory_lots: { select: { id: true, lotNo: true, grade: true } } },
                            },
                        },
                    },
                },
            }),
            this.prisma.roastingJob.findMany({
                where: { status: { in: ['SCHEDULED', 'PENDING'] } },
                orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'asc' }],
                include: {
                    coffee_origins: { select: { id: true, name: true, code: true } },
                    machines: { select: { id: true, name: true, machineId: true, status: true } },
                    orders: { select: { id: true, orderNo: true, status: true, isUrgent: true, priority: true, customers: { select: { name: true } } } },
                    green_handover: {
                        select: {
                            id: true,
                            handoverNo: true,
                            status: true,
                            dispatchedWeightKg: true,
                            receivedWeightKg: true,
                            weightDifferenceKg: true,
                            authorizedWeightKg: true,
                            verifiedAt: true,
                            storekeeper: { select: { name: true } },
                        },
                    },
                    roasting_job_lots: {
                        include: { inventory_lots: { select: { id: true, lotNo: true, grade: true, availableWeightKg: true } } },
                    },
                },
            }),
            this.prisma.roastingBatch.findMany({
                where: { status: 'COMPLETED' },
                take: 10,
                orderBy: { completedAt: 'desc' },
                include: {
                    output_lot: { select: { id: true, lotNo: true, availableWeightKg: true, totalWeightKg: true, warehouses: { select: { name: true } } } },
                    roasting_jobs: {
                        include: {
                            coffee_origins: { select: { id: true, name: true, code: true } },
                            machines: { select: { id: true, name: true } },
                            orders: { select: { id: true, orderNo: true } },
                        },
                    },
                },
            }),
            this.getEligibleGreenLots(),
            this.prisma.inventoryLot.findMany({
                where: { type: 'ROASTED', isActive: true, availableWeightKg: { gt: 0 } },
                orderBy: { createdAt: 'desc' },
                include: {
                    coffee_origins: { select: { id: true, name: true, code: true } },
                    warehouses: { select: { id: true, name: true, code: true } },
                    roasting_batch_output: { select: { id: true, batchNo: true, yieldPercent: true, completedAt: true } },
                },
            }),
            this.prisma.machine.findMany({
                where: { type: 'ROASTER' },
                orderBy: { machineId: 'asc' },
            }),
            this.prisma.roastYieldStandard.findMany({
                orderBy: { roastLevel: 'asc' },
            }),
            this.prisma.packingJob.count({
                where: { status: { in: ['PENDING', 'SCHEDULED', 'IN_PROGRESS'] } },
            }),
            this.prisma.greenCoffeeHandover.findMany({
                where: {
                    status: 'DISPATCHED',
                    OR: [{ orderId: null }, { order: { status: { notIn: ['CANCELLED', 'REJECTED'] } } }],
                },
                include: {
                    order: { select: { id: true, orderNo: true, status: true, isUrgent: true, priority: true, customers: { select: { name: true } } } },
                    coffee_origins: { select: { id: true, name: true, code: true } },
                    storekeeper: { select: { id: true, name: true } },
                    lots: {
                        include: { inventory_lot: { select: { id: true, lotNo: true, grade: true } } },
                        orderBy: { sequence: 'asc' },
                    },
                },
                orderBy: [{ isUrgent: 'desc' }, { dispatchedAt: 'asc' }],
            }),
            this.prisma.greenCoffeeHandover.findMany({
                where: {
                    status: 'DISCREPANCY',
                    OR: [{ orderId: null }, { order: { status: { notIn: ['CANCELLED', 'REJECTED'] } } }],
                },
                include: {
                    order: { select: { id: true, orderNo: true, status: true, isUrgent: true, priority: true, customers: { select: { name: true } } } },
                    coffee_origins: { select: { id: true, name: true, code: true } },
                    storekeeper: { select: { id: true, name: true } },
                    lots: {
                        include: { inventory_lot: { select: { id: true, lotNo: true, grade: true } } },
                        orderBy: { sequence: 'asc' },
                    },
                },
                orderBy: [{ isUrgent: 'desc' }, { dispatchedAt: 'asc' }],
            }),
        ]);
        activeBatches.sort((a, b) => (b.roasting_jobs?.orders?.isUrgent ? 1 : 0) - (a.roasting_jobs?.orders?.isUrgent ? 1 : 0));
        scheduledJobs.sort((a, b) => (b.orders?.isUrgent ? 1 : 0) - (a.orders?.isUrgent ? 1 : 0));
        const todayCompleted = recentCompletedBatches.filter((b) => b.completedAt && new Date(b.completedAt) >= startOfToday);
        const todayRoastedKg = Number(todayCompleted.reduce((sum, b) => sum + (b.roastedOutputKg ?? 0), 0).toFixed(2));
        const roastedAvailableKg = Number(roastedLots.reduce((sum, l) => sum + l.availableWeightKg, 0).toFixed(2));
        const greenAvailableKg = Number(eligibleGreenLots.reduce((sum, l) => sum + l.availableWeightKg, 0).toFixed(2));
        const greenByOriginMap = new Map();
        for (const lot of eligibleGreenLots) {
            const key = lot.originId;
            const prev = greenByOriginMap.get(key) || {
                originId: lot.originId,
                originName: lot.coffee_origins.name,
                code: lot.coffee_origins.code,
                availableKg: 0,
                reservedKg: 0,
                lotCount: 0,
            };
            prev.availableKg = Number((prev.availableKg + lot.availableWeightKg).toFixed(2));
            prev.reservedKg = Number((prev.reservedKg + lot.reservedWeightKg).toFixed(2));
            prev.lotCount += 1;
            greenByOriginMap.set(key, prev);
        }
        return {
            stats: {
                ...stats,
                todayBatches: todayCompleted.length,
                todayRoastedKg,
                greenAvailableKg,
                roastedAvailableKg,
                roastedLotCount: roastedLots.length,
                pendingOrdersCount: orderQueue.filter((o) => !o.existingRoastingJob).length,
                pendingPackingJobs,
                pendingHandoversCount: pendingHandovers.length,
                discrepancyHandoversCount: discrepancyHandovers.length,
            },
            pendingHandovers,
            discrepancyHandovers,
            orderQueue,
            activeBatches,
            scheduledJobs: scheduledJobs.map((j) => ({
                ...j,
                handoverVerified: !j.orderId || ['VERIFIED', 'RESOLVED'].includes(j.green_handover?.status || ''),
            })),
            recentCompletedBatches: recentCompletedBatches.map((b) => ({
                ...b,
                roastLossKg: Number((b.greenInputKg - (b.roastedOutputKg ?? 0)).toFixed(2)),
            })),
            eligibleGreenLots,
            greenByOrigin: Array.from(greenByOriginMap.values()),
            roastedLots,
            machines,
            yieldStandards,
        };
    }
    async getStats() {
        const [completedBatches, activeBatches, scheduledJobs] = await Promise.all([
            this.prisma.roastingBatch.findMany({
                where: { status: 'COMPLETED' },
                select: { greenInputKg: true, roastedOutputKg: true, yieldPercent: true },
            }),
            this.prisma.roastingBatch.count({ where: { status: 'IN_PROGRESS' } }),
            this.prisma.roastingJob.count({ where: { status: 'SCHEDULED' } }),
        ]);
        const totalGreenUsed = completedBatches.reduce((s, b) => s + b.greenInputKg, 0);
        const totalRoasted = completedBatches.reduce((s, b) => s + (b.roastedOutputKg ?? 0), 0);
        const totalLossKg = Number((totalGreenUsed - totalRoasted).toFixed(2));
        const avgYield = completedBatches.length
            ? completedBatches.reduce((s, b) => s + (b.yieldPercent ?? 0), 0) / completedBatches.length
            : 0;
        const avgLossPercent = completedBatches.length && totalGreenUsed > 0
            ? Number(((totalLossKg / totalGreenUsed) * 100).toFixed(2))
            : 0;
        return {
            totalBatches: completedBatches.length,
            activeBatches,
            scheduledJobs,
            totalGreenUsed: Math.round(totalGreenUsed * 100) / 100,
            totalRoasted: Math.round(totalRoasted * 100) / 100,
            totalLossKg,
            avgYield: Math.round(avgYield * 10) / 10,
            avgLossPercent,
        };
    }
    determineLowestGrade(grades) {
        if (!grades || grades.length === 0)
            return null;
        const gradeOrder = ['SPECIALTY', 'PREMIUM', 'GRADE_1', 'GRADE_2', 'GRADE_3', 'BELOW_GRADE'];
        let lowestIndex = -1;
        for (const grade of grades) {
            if (grade) {
                const index = gradeOrder.indexOf(grade);
                if (index > lowestIndex)
                    lowestIndex = index;
            }
        }
        return lowestIndex >= 0 ? gradeOrder[lowestIndex] : null;
    }
};
exports.RoastingService = RoastingService;
exports.RoastingService = RoastingService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], RoastingService);
function b_status(status, greenInput, roastLossKg) {
    if (status === 'COMPLETED' && greenInput > 0 && roastLossKg !== null) {
        return Number(((roastLossKg / greenInput) * 100).toFixed(2));
    }
    return null;
}
//# sourceMappingURL=roasting.service.js.map