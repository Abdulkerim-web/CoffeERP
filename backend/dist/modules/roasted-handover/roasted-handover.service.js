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
exports.RoastedHandoverService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const roundKg = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
let RoastedHandoverService = class RoastedHandoverService {
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
    }
    async getRoasterQueue() {
        const [readyBatches, returnedHandovers, recentHandovers] = await Promise.all([
            this.prisma.roastingBatch.findMany({
                where: {
                    status: 'COMPLETED',
                    outputLotId: { not: null },
                    roasted_handover: null,
                    output_lot: {
                        custodyStatus: client_1.RoastedCustodyStatus.ROASTED_WITH_ROASTER,
                    },
                },
                include: {
                    output_lot: { include: { warehouses: true } },
                    roasting_jobs: {
                        include: {
                            coffee_origins: true,
                            orders: { select: { id: true, orderNo: true, isUrgent: true, customers: { select: { name: true } } } },
                        },
                    },
                },
                orderBy: { completedAt: 'desc' },
            }),
            this.prisma.roastedCoffeeHandover.findMany({
                where: { status: client_1.RoastedHandoverStatus.RETURNED_FOR_REVIEW },
                include: this.handoverInclude(),
                orderBy: { returnedAt: 'desc' },
            }),
            this.prisma.roastedCoffeeHandover.findMany({
                where: { status: { in: [client_1.RoastedHandoverStatus.DISPATCHED, client_1.RoastedHandoverStatus.RESUBMITTED, client_1.RoastedHandoverStatus.ACCEPTED] } },
                include: this.handoverInclude(),
                orderBy: { updatedAt: 'desc' },
                take: 20,
            }),
        ]);
        return { readyBatches, returnedHandovers, recentHandovers };
    }
    async getStorekeeperQueue() {
        const [pendingHandovers, returnedHandovers, acceptedHandovers] = await Promise.all([
            this.prisma.roastedCoffeeHandover.findMany({
                where: { status: { in: [client_1.RoastedHandoverStatus.DISPATCHED, client_1.RoastedHandoverStatus.RESUBMITTED] } },
                include: this.handoverInclude(),
                orderBy: { sentAt: 'asc' },
            }),
            this.prisma.roastedCoffeeHandover.findMany({
                where: { status: client_1.RoastedHandoverStatus.RETURNED_FOR_REVIEW },
                include: this.handoverInclude(),
                orderBy: { returnedAt: 'desc' },
                take: 20,
            }),
            this.prisma.roastedCoffeeHandover.findMany({
                where: { status: client_1.RoastedHandoverStatus.ACCEPTED },
                include: this.handoverInclude(),
                orderBy: { acceptedAt: 'desc' },
                take: 25,
            }),
        ]);
        return { pendingHandovers, returnedHandovers, acceptedHandovers };
    }
    async findOne(id) {
        const handover = await this.prisma.roastedCoffeeHandover.findUnique({
            where: { id },
            include: this.handoverInclude(),
        });
        if (!handover)
            throw new common_1.NotFoundException('Roasted coffee handover not found');
        return handover;
    }
    async sendToStorekeeper(roasterId, dto) {
        const roasterReportedKg = roundKg(Number(dto.roasterReportedKg));
        if (!Number.isFinite(roasterReportedKg) || roasterReportedKg <= 0) {
            throw new common_1.BadRequestException('Reported roasted weight must be greater than zero.');
        }
        const batch = await this.prisma.roastingBatch.findUnique({
            where: { id: dto.roastingBatchId },
            include: {
                output_lot: true,
                roasted_handover: { include: this.handoverInclude() },
                roasting_jobs: {
                    include: {
                        coffee_origins: true,
                        orders: { select: { id: true, orderNo: true, isUrgent: true } },
                    },
                },
            },
        });
        if (!batch)
            throw new common_1.NotFoundException('Roasting batch not found.');
        if (batch.status !== 'COMPLETED' || !batch.outputLotId || !batch.output_lot) {
            throw new common_1.BadRequestException('Only completed roasting batches with a registered roasted output lot can be sent to Storekeeper.');
        }
        if (batch.roasted_handover && batch.roasted_handover.status !== client_1.RoastedHandoverStatus.CANCELLED) {
            return {
                success: true,
                alreadySent: true,
                handover: batch.roasted_handover,
                message: `Handover ${batch.roasted_handover.handoverNo} has already been sent for batch ${batch.batchNo}.`,
            };
        }
        const batchProducedKg = roundKg(Number(batch.roastedOutputKg ?? batch.output_lot.totalWeightKg ?? 0));
        if (roasterReportedKg > batchProducedKg + 0.05) {
            throw new common_1.BadRequestException(`Cannot transfer ${roasterReportedKg} kg: exceeds actual produced batch weight (${batchProducedKg} kg).`);
        }
        const job = batch.roasting_jobs;
        const customerTarget = roundKg(Number(job.customerTargetKg || 0));
        const effectiveCustomerCap = customerTarget > 0
            ? customerTarget
            : job.orderId
                ? roundKg(Math.max(0, Number(job.targetWeightKg || roasterReportedKg) - Number(job.reserveTargetKg || 0)))
                : 0;
        const customerAllocatedKg = roundKg(Math.min(roasterReportedKg, effectiveCustomerCap));
        const reserveAllocatedKg = roundKg(Math.max(0, roasterReportedKg - customerAllocatedKg));
        const handover = await this.prisma.$transaction(async (tx) => {
            const year = new Date().getFullYear();
            const prefix = `RCH-${year}-`;
            const last = await tx.roastedCoffeeHandover.findFirst({
                where: { handoverNo: { startsWith: prefix } },
                orderBy: { handoverNo: 'desc' },
                select: { handoverNo: true },
            });
            const seq = last ? parseInt(last.handoverNo.replace(prefix, ''), 10) || 0 : 0;
            const handoverNo = `${prefix}${String(seq + 1).padStart(4, '0')}`;
            const created = await tx.roastedCoffeeHandover.create({
                data: {
                    handoverNo,
                    roastingBatchId: batch.id,
                    roastingJobId: job.id,
                    lotId: batch.outputLotId,
                    orderId: job.orderId || null,
                    originId: job.originId,
                    roastLevel: batch.roastLevel,
                    productForm: batch.output_lot.productForm || 'WHOLE_BEAN',
                    batchProducedKg,
                    roasterReportedKg,
                    customerAllocatedKg,
                    reserveAllocatedKg,
                    status: client_1.RoastedHandoverStatus.DISPATCHED,
                    roasterId,
                    roasterNotes: dto.roasterNotes || null,
                    revisionHistory: [
                        {
                            revision: 1,
                            action: 'DISPATCHED',
                            byId: roasterId,
                            roasterReportedKg,
                            notes: dto.roasterNotes || null,
                            at: new Date().toISOString(),
                        },
                    ],
                },
                include: this.handoverInclude(),
            });
            await tx.inventoryLot.update({
                where: { id: batch.outputLotId },
                data: {
                    custodyStatus: client_1.RoastedCustodyStatus.IN_TRANSIT_TO_STOREKEEPER,
                    availableWeightKg: 0,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: roasterId,
                    action: 'CREATE',
                    entityType: 'ROASTED_HANDOVER',
                    entityId: created.id,
                    newValues: { handoverNo, batchNo: batch.batchNo, roasterReportedKg, customerAllocatedKg, reserveAllocatedKg },
                },
            });
            return created;
        });
        await this.dispatchNonBlocking([
            this.notifications?.notifyRolesIdempotent({
                roles: [client_1.UserRole.STORE_KEEPER],
                type: 'ORDER',
                priority: job.orders?.isUrgent ? 'CRITICAL' : 'HIGH',
                actionRequired: true,
                category: 'PRODUCTION',
                dedupeKey: `roasted-handover-receive-${handover.id}`,
                title: `Roasted Coffee Ready for Receipt — ${handover.handoverNo}`,
                message: `Head Roaster sent ${roasterReportedKg} kg of ${batch.roastLevel} ${job.coffee_origins.name} (Batch ${batch.batchNo}, Lot ${batch.output_lot.lotNo})${job.orders ? ` for ${job.orders.orderNo}` : ''}. Weigh and verify receipt.`,
                entityType: 'ROASTED_HANDOVER',
                entityId: handover.id,
            }),
        ]);
        return {
            success: true,
            alreadySent: false,
            handover,
            message: `Roasted handover ${handover.handoverNo} (${roasterReportedKg} kg) sent to Storekeeper for receipt verification.`,
        };
    }
    async acceptReceipt(handoverId, storekeeperId, dto) {
        const storekeeperReceivedKg = roundKg(Number(dto.storekeeperReceivedKg));
        if (!Number.isFinite(storekeeperReceivedKg) || storekeeperReceivedKg <= 0) {
            throw new common_1.BadRequestException('Actual received weight must be greater than zero.');
        }
        const existing = await this.prisma.roastedCoffeeHandover.findUnique({
            where: { id: handoverId },
            include: this.handoverInclude(),
        });
        if (!existing)
            throw new common_1.NotFoundException('Roasted coffee handover not found.');
        if (existing.status === client_1.RoastedHandoverStatus.ACCEPTED) {
            return {
                success: true,
                alreadyAccepted: true,
                handover: existing,
                message: `Handover ${existing.handoverNo} was already accepted (${existing.storekeeperReceivedKg} kg).`,
            };
        }
        if (existing.status !== client_1.RoastedHandoverStatus.DISPATCHED &&
            existing.status !== client_1.RoastedHandoverStatus.RESUBMITTED) {
            throw new common_1.BadRequestException(`Cannot accept handover ${existing.handoverNo} while status is ${existing.status}.`);
        }
        const result = await this.prisma.$transaction(async (tx) => {
            const claim = await tx.roastedCoffeeHandover.updateMany({
                where: {
                    id: handoverId,
                    status: { in: [client_1.RoastedHandoverStatus.DISPATCHED, client_1.RoastedHandoverStatus.RESUBMITTED] },
                },
                data: { status: client_1.RoastedHandoverStatus.ACCEPTED },
            });
            if (claim.count === 0) {
                const latest = await tx.roastedCoffeeHandover.findUnique({
                    where: { id: handoverId },
                    include: this.handoverInclude(),
                });
                if (latest?.status === client_1.RoastedHandoverStatus.ACCEPTED) {
                    return { alreadyAccepted: true, handover: latest };
                }
                throw new common_1.ConflictException(`Handover ${existing.handoverNo} was modified by another request.`);
            }
            const weightDifferenceKg = roundKg(storekeeperReceivedKg - existing.roasterReportedKg);
            const acceptedCustomerKg = roundKg(Math.min(storekeeperReceivedKg, existing.customerAllocatedKg));
            const acceptedReserveKg = roundKg(Math.max(0, storekeeperReceivedKg - acceptedCustomerKg));
            const prevHistory = Array.isArray(existing.revisionHistory) ? existing.revisionHistory : [];
            const nextHistory = [
                ...prevHistory,
                {
                    revision: prevHistory.length + 1,
                    action: 'ACCEPTED',
                    byId: storekeeperId,
                    roasterReportedKg: existing.roasterReportedKg,
                    storekeeperReceivedKg,
                    weightDifferenceKg,
                    notes: dto.storekeeperNotes || null,
                    at: new Date().toISOString(),
                },
            ];
            const updatedHandover = await tx.roastedCoffeeHandover.update({
                where: { id: handoverId },
                data: {
                    status: client_1.RoastedHandoverStatus.ACCEPTED,
                    storekeeperId,
                    acceptedAt: new Date(),
                    storekeeperReceivedKg,
                    acceptedCustomerKg,
                    acceptedReserveKg,
                    weightDifferenceKg,
                    storekeeperNotes: dto.storekeeperNotes || null,
                    revisionHistory: nextHistory,
                },
                include: this.handoverInclude(),
            });
            const currentLot = await tx.inventoryLot.findUnique({
                where: { id: existing.lotId },
            });
            if (!currentLot) {
                throw new common_1.NotFoundException('Linked roasted inventory lot not found.');
            }
            await tx.inventoryLot.update({
                where: { id: existing.lotId },
                data: {
                    custodyStatus: client_1.RoastedCustodyStatus.ACCEPTED_BY_STOREKEEPER,
                    totalWeightKg: storekeeperReceivedKg,
                    availableWeightKg: storekeeperReceivedKg,
                    isReserveStock: acceptedReserveKg > 0,
                    reserveAllocatedKg: acceptedReserveKg,
                },
            });
            const lotDelta = roundKg(storekeeperReceivedKg - Number(currentLot.totalWeightKg || 0));
            await tx.inventoryLedger.create({
                data: {
                    lotId: existing.lotId,
                    type: lotDelta === 0 ? 'TRANSFER' : 'ADJUSTMENT',
                    quantity: Math.abs(lotDelta),
                    balanceAfter: storekeeperReceivedKg,
                    reference: `Roasted Receipt: ${existing.handoverNo}`,
                    notes: `Storekeeper accepted custody of ${currentLot.lotNo}. Roaster reported: ${existing.roasterReportedKg} kg, Storekeeper accepted: ${storekeeperReceivedKg} kg (Diff: ${weightDifferenceKg} kg). Customer: ${acceptedCustomerKg} kg, Reserve: ${acceptedReserveKg} kg.`,
                },
            });
            if (existing.orderId) {
                const linkedOrder = await tx.order.findUnique({
                    where: { id: existing.orderId },
                    include: { order_line_items: true },
                });
                const matchingLine = linkedOrder?.order_line_items.find((li) => li.originId === existing.originId &&
                    li.roastLevel === existing.roastLevel &&
                    li.productForm !== 'RAW');
                if (matchingLine) {
                    const acceptedSumRows = await tx.roastedCoffeeHandover.findMany({
                        where: {
                            orderId: existing.orderId,
                            originId: existing.originId,
                            roastLevel: existing.roastLevel,
                            status: client_1.RoastedHandoverStatus.ACCEPTED,
                        },
                        select: { acceptedCustomerKg: true },
                    });
                    const totalAcceptedCustomerKg = roundKg(acceptedSumRows.reduce((s, r) => s + Number(r.acceptedCustomerKg || 0), 0));
                    await tx.orderLineItem.update({
                        where: { id: matchingLine.id },
                        data: { producedQtyKg: totalAcceptedCustomerKg },
                    });
                }
            }
            await this.notifications?.resolveActionableNotifications('ROASTED_HANDOVER', handoverId, tx);
            await tx.auditLog.create({
                data: {
                    userId: storekeeperId,
                    action: 'UPDATE',
                    entityType: 'ROASTED_HANDOVER',
                    entityId: handoverId,
                    newValues: {
                        status: 'ACCEPTED',
                        storekeeperReceivedKg,
                        weightDifferenceKg,
                        acceptedCustomerKg,
                        acceptedReserveKg,
                    },
                },
            });
            return { alreadyAccepted: false, handover: updatedHandover };
        });
        if (!result.alreadyAccepted) {
            await this.dispatchNonBlocking([
                this.notifications?.notifyRolesIdempotent({
                    roles: [client_1.UserRole.HEAD_ROASTER],
                    type: 'GENERAL',
                    category: 'PRODUCTION',
                    dedupeKey: `roasted-handover-accepted-${handoverId}`,
                    title: `Roasted Handover Accepted — ${existing.handoverNo}`,
                    message: `Storekeeper accepted ${storekeeperReceivedKg} kg of ${existing.coffee_origins.name} (${existing.roastLevel}) for Lot ${existing.inventory_lot.lotNo} (Roaster reported: ${existing.roasterReportedKg} kg).`,
                    entityType: 'ROASTED_HANDOVER',
                    entityId: handoverId,
                }),
                this.notifications?.notifyRolesIdempotent({
                    roles: [client_1.UserRole.STORE_KEEPER],
                    type: 'ORDER',
                    priority: existing.order?.isUrgent ? 'CRITICAL' : 'MEDIUM',
                    actionRequired: Boolean(existing.orderId),
                    category: 'PRODUCTION',
                    dedupeKey: `roasted-ready-pkg-${handoverId}`,
                    title: existing.order
                        ? `Accepted Coffee Ready for Packaging — ${existing.order.orderNo}`
                        : `Reserve Coffee Accepted — ${existing.inventory_lot.lotNo}`,
                    message: `${storekeeperReceivedKg} kg of ${existing.coffee_origins.name} (${existing.roastLevel}) is now in Storekeeper custody (Lot ${existing.inventory_lot.lotNo}).${existing.order ? ` Proceed to Packaging for ${existing.order.orderNo}.` : ''}`,
                    entityType: existing.orderId ? 'Order' : 'INVENTORYLOT',
                    entityId: existing.orderId || existing.lotId,
                }),
            ]);
        }
        return {
            success: true,
            alreadyAccepted: result.alreadyAccepted,
            handover: result.handover,
            message: `Receipt approved and accepted (${storekeeperReceivedKg} kg in Storekeeper custody).`,
        };
    }
    async returnForReview(handoverId, storekeeperId, dto) {
        const reason = (dto.returnReason || '').trim();
        if (!reason) {
            throw new common_1.BadRequestException('A reason is mandatory when returning roasted coffee for review.');
        }
        const storekeeperReceivedKg = roundKg(Number(dto.storekeeperReceivedKg));
        if (!Number.isFinite(storekeeperReceivedKg) || storekeeperReceivedKg < 0) {
            throw new common_1.BadRequestException('Storekeeper weighed quantity must be zero or positive.');
        }
        const existing = await this.prisma.roastedCoffeeHandover.findUnique({
            where: { id: handoverId },
            include: this.handoverInclude(),
        });
        if (!existing)
            throw new common_1.NotFoundException('Roasted coffee handover not found.');
        if (existing.status !== client_1.RoastedHandoverStatus.DISPATCHED &&
            existing.status !== client_1.RoastedHandoverStatus.RESUBMITTED) {
            throw new common_1.BadRequestException(`Cannot return handover ${existing.handoverNo} while status is ${existing.status}.`);
        }
        const weightDifferenceKg = roundKg(storekeeperReceivedKg - existing.roasterReportedKg);
        const nextReturnCount = (existing.returnCount || 0) + 1;
        const updated = await this.prisma.$transaction(async (tx) => {
            const prevHistory = Array.isArray(existing.revisionHistory) ? existing.revisionHistory : [];
            const nextHistory = [
                ...prevHistory,
                {
                    revision: prevHistory.length + 1,
                    action: 'RETURNED_FOR_REVIEW',
                    byId: storekeeperId,
                    roasterReportedKg: existing.roasterReportedKg,
                    storekeeperReceivedKg,
                    weightDifferenceKg,
                    reason,
                    notes: dto.storekeeperNotes || null,
                    at: new Date().toISOString(),
                },
            ];
            const row = await tx.roastedCoffeeHandover.update({
                where: { id: handoverId },
                data: {
                    status: client_1.RoastedHandoverStatus.RETURNED_FOR_REVIEW,
                    storekeeperId,
                    storekeeperReceivedKg,
                    weightDifferenceKg,
                    returnedById: storekeeperId,
                    returnedAt: new Date(),
                    returnReason: reason,
                    returnCount: nextReturnCount,
                    storekeeperNotes: dto.storekeeperNotes || null,
                    revisionHistory: nextHistory,
                },
                include: this.handoverInclude(),
            });
            await tx.inventoryLot.update({
                where: { id: existing.lotId },
                data: {
                    custodyStatus: client_1.RoastedCustodyStatus.RETURNED_TO_ROASTER,
                    availableWeightKg: 0,
                },
            });
            await this.notifications?.resolveActionableNotifications('ROASTED_HANDOVER', handoverId, tx);
            await tx.auditLog.create({
                data: {
                    userId: storekeeperId,
                    action: 'UPDATE',
                    entityType: 'ROASTED_HANDOVER',
                    entityId: handoverId,
                    newValues: { status: 'RETURNED_FOR_REVIEW', storekeeperReceivedKg, weightDifferenceKg, reason },
                },
            });
            return row;
        });
        await this.dispatchNonBlocking([
            this.notifications?.notifyRolesIdempotent({
                roles: [client_1.UserRole.HEAD_ROASTER],
                type: 'STOCK_ALERT',
                priority: 'HIGH',
                actionRequired: true,
                category: 'PRODUCTION',
                dedupeKey: `roasted-handover-returned-${handoverId}-${nextReturnCount}`,
                title: `Roasted Handover Returned for Review — ${existing.handoverNo}`,
                message: `Storekeeper weighed ${storekeeperReceivedKg} kg vs reported ${existing.roasterReportedKg} kg (Diff: ${weightDifferenceKg} kg). Reason: ${reason}`,
                entityType: 'ROASTED_HANDOVER',
                entityId: handoverId,
            }),
        ]);
        return {
            success: true,
            handover: updated,
            message: `Handover ${existing.handoverNo} returned to Head Roaster for review.`,
        };
    }
    async resubmit(handoverId, roasterId, dto) {
        const roasterReportedKg = roundKg(Number(dto.roasterReportedKg));
        if (!Number.isFinite(roasterReportedKg) || roasterReportedKg <= 0) {
            throw new common_1.BadRequestException('Corrected roasted weight must be greater than zero.');
        }
        const existing = await this.prisma.roastedCoffeeHandover.findUnique({
            where: { id: handoverId },
            include: this.handoverInclude(),
        });
        if (!existing)
            throw new common_1.NotFoundException('Roasted coffee handover not found.');
        if (existing.status !== client_1.RoastedHandoverStatus.RETURNED_FOR_REVIEW) {
            throw new common_1.BadRequestException(`Only RETURNED_FOR_REVIEW handovers can be resubmitted (current status: ${existing.status}).`);
        }
        if (roasterReportedKg > existing.batchProducedKg + 0.05) {
            throw new common_1.BadRequestException(`Corrected weight (${roasterReportedKg} kg) cannot exceed batch produced weight (${existing.batchProducedKg} kg).`);
        }
        const customerCap = roundKg(Number(existing.roasting_job?.customerTargetKg || existing.customerAllocatedKg || 0));
        const customerAllocatedKg = roundKg(Math.min(roasterReportedKg, customerCap));
        const reserveAllocatedKg = roundKg(Math.max(0, roasterReportedKg - customerAllocatedKg));
        const updated = await this.prisma.$transaction(async (tx) => {
            const prevHistory = Array.isArray(existing.revisionHistory) ? existing.revisionHistory : [];
            const nextHistory = [
                ...prevHistory,
                {
                    revision: prevHistory.length + 1,
                    action: 'RESUBMITTED',
                    byId: roasterId,
                    previousReportedKg: existing.roasterReportedKg,
                    roasterReportedKg,
                    notes: dto.roasterNotes || null,
                    at: new Date().toISOString(),
                },
            ];
            const row = await tx.roastedCoffeeHandover.update({
                where: { id: handoverId },
                data: {
                    status: client_1.RoastedHandoverStatus.RESUBMITTED,
                    roasterReportedKg,
                    customerAllocatedKg,
                    reserveAllocatedKg,
                    resubmittedById: roasterId,
                    resubmittedAt: new Date(),
                    roasterNotes: dto.roasterNotes ?? existing.roasterNotes,
                    revisionHistory: nextHistory,
                },
                include: this.handoverInclude(),
            });
            await tx.inventoryLot.update({
                where: { id: existing.lotId },
                data: {
                    custodyStatus: client_1.RoastedCustodyStatus.IN_TRANSIT_TO_STOREKEEPER,
                    availableWeightKg: 0,
                },
            });
            await this.notifications?.resolveActionableNotifications('ROASTED_HANDOVER', handoverId, tx);
            await tx.auditLog.create({
                data: {
                    userId: roasterId,
                    action: 'UPDATE',
                    entityType: 'ROASTED_HANDOVER',
                    entityId: handoverId,
                    newValues: { status: 'RESUBMITTED', roasterReportedKg, customerAllocatedKg, reserveAllocatedKg },
                },
            });
            return row;
        });
        await this.dispatchNonBlocking([
            this.notifications?.notifyRolesIdempotent({
                roles: [client_1.UserRole.STORE_KEEPER],
                type: 'ORDER',
                priority: 'HIGH',
                actionRequired: true,
                category: 'PRODUCTION',
                dedupeKey: `roasted-handover-resubmitted-${handoverId}-${existing.returnCount}`,
                title: `Corrected Roasted Handover Resubmitted — ${existing.handoverNo}`,
                message: `Head Roaster corrected and resubmitted ${roasterReportedKg} kg of ${existing.coffee_origins.name} (${existing.roastLevel}) for Lot ${existing.inventory_lot.lotNo}. Please reinspect and verify.`,
                entityType: 'ROASTED_HANDOVER',
                entityId: handoverId,
            }),
        ]);
        return {
            success: true,
            handover: updated,
            message: `Handover ${existing.handoverNo} corrected (${roasterReportedKg} kg) and resubmitted to Storekeeper.`,
        };
    }
    handoverInclude() {
        return {
            roasting_batch: { select: { id: true, batchNo: true, greenInputKg: true, roastedOutputKg: true, yieldPercent: true, completedAt: true } },
            roasting_job: { select: { id: true, jobNo: true, customerTargetKg: true, reserveTargetKg: true } },
            inventory_lot: { include: { warehouses: true } },
            order: { select: { id: true, orderNo: true, isUrgent: true, customers: { select: { name: true } } } },
            coffee_origins: true,
            roaster: { select: { id: true, name: true, role: true } },
            storekeeper: { select: { id: true, name: true, role: true } },
            returned_by: { select: { id: true, name: true, role: true } },
            resubmitted_by: { select: { id: true, name: true, role: true } },
        };
    }
    async dispatchNonBlocking(tasks) {
        const valid = tasks.filter(Boolean).map((p) => p.catch(() => { }));
        if (valid.length === 0)
            return;
        let timer;
        await Promise.race([
            Promise.allSettled(valid),
            new Promise((resolve) => {
                timer = setTimeout(resolve, 1500);
                if (typeof timer.unref === 'function')
                    timer.unref();
            }),
        ]);
        if (timer)
            clearTimeout(timer);
    }
};
exports.RoastedHandoverService = RoastedHandoverService;
exports.RoastedHandoverService = RoastedHandoverService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], RoastedHandoverService);
//# sourceMappingURL=roasted-handover.service.js.map