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
exports.FulfillmentService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const sales_commissions_service_1 = require("../sales-commissions/sales-commissions.service");
let FulfillmentService = class FulfillmentService {
    constructor(prisma, salesCommissionsService) {
        this.prisma = prisma;
        this.salesCommissionsService = salesCommissionsService;
    }
    async ensureFulfillmentForOrder(tx, orderId) {
        const order = await tx.order.findUnique({
            where: { id: orderId },
            include: {
                customers: true,
                order_line_items: { include: { coffee_origins: true } },
                fulfillment: true,
            },
        });
        if (!order)
            return null;
        const allRaw = order.order_line_items.length > 0 &&
            order.order_line_items.every((l) => l.productForm === 'RAW');
        const pathType = allRaw
            ? client_1.FulfillmentPathType.GREEN_DIRECT
            : client_1.FulfillmentPathType.ROASTED_PRODUCTION;
        const orderedQtyKg = Number(order.order_line_items.reduce((s, l) => s + Number(l.weightKg || 0), 0).toFixed(2));
        const isReadyForPrep = pathType === client_1.FulfillmentPathType.GREEN_DIRECT ||
            order.status === client_1.OrderStatus.PACKED ||
            order.status === client_1.OrderStatus.CONFIRMED;
        const targetStatus = isReadyForPrep
            ? client_1.FulfillmentStatus.AWAITING_PREPARATION
            : client_1.FulfillmentStatus.AWAITING_PRODUCTION;
        if (order.fulfillment) {
            if (order.fulfillment.status === client_1.FulfillmentStatus.AWAITING_PRODUCTION &&
                isReadyForPrep) {
                const updated = await tx.orderFulfillment.update({
                    where: { id: order.fulfillment.id },
                    data: { status: client_1.FulfillmentStatus.AWAITING_PREPARATION },
                });
                await this.notifyRolesTx(tx, [client_1.UserRole.STORE_KEEPER], client_1.NotificationType.ORDER, `Roasted Order Ready for Fulfillment — ${order.orderNo}`, `Order ${order.orderNo} for ${order.customers?.name || 'Customer'} (${orderedQtyKg} kg) finished production/packaging and is ready for Storekeeper preparation.`, 'OrderFulfillment', updated.id);
                return updated;
            }
            return order.fulfillment;
        }
        const count = await tx.orderFulfillment.count();
        let seq = count + 1;
        const yr = new Date().getFullYear();
        let fulfillmentNo = `FUL-${yr}-${String(seq).padStart(4, '0')}`;
        while (await tx.orderFulfillment.findUnique({ where: { fulfillmentNo } })) {
            seq++;
            fulfillmentNo = `FUL-${yr}-${String(seq).padStart(4, '0')}`;
        }
        const created = await tx.orderFulfillment.create({
            data: {
                fulfillmentNo,
                orderId: order.id,
                pathType,
                status: targetStatus,
                orderedQtyKg,
            },
        });
        if (targetStatus === client_1.FulfillmentStatus.AWAITING_PREPARATION) {
            const label = pathType === client_1.FulfillmentPathType.GREEN_DIRECT ? 'Green Coffee Direct Order' : 'Roasted Order';
            await this.notifyRolesTx(tx, [client_1.UserRole.STORE_KEEPER], client_1.NotificationType.ORDER, `${label} Ready for Preparation — ${order.orderNo}`, `Order ${order.orderNo} for ${order.customers?.name || 'Customer'} (${orderedQtyKg} kg) is approved and awaiting warehouse preparation.`, 'OrderFulfillment', created.id);
        }
        return created;
    }
    async getFulfillmentQueue(query) {
        const where = {
            ...(query.status && { status: query.status }),
            ...(query.pathType && { pathType: query.pathType }),
            ...(query.search && {
                OR: [
                    { fulfillmentNo: { contains: query.search, mode: 'insensitive' } },
                    { order: { orderNo: { contains: query.search, mode: 'insensitive' } } },
                    { order: { customers: { name: { contains: query.search, mode: 'insensitive' } } } },
                ],
            }),
        };
        const items = await this.prisma.orderFulfillment.findMany({
            where,
            orderBy: { updatedAt: 'desc' },
            include: {
                order: {
                    select: {
                        id: true,
                        orderNo: true,
                        status: true,
                        isUrgent: true,
                        priority: true,
                        requiresProduction: true,
                        approvedAt: true,
                        deliveryDate: true,
                        deliveryAddress: true,
                        customerInstructions: true,
                        notes: true,
                        fulfillmentType: true,
                        customers: { select: { id: true, name: true, phone: true, address: true, city: true } },
                        order_line_items: {
                            include: {
                                coffee_origins: { select: { id: true, name: true, code: true, region: true } },
                                package_sizes: { select: { id: true, name: true, weightKg: true } },
                                packing_materials: { select: { id: true, name: true } },
                            },
                        },
                        inventory_reservations: {
                            where: { status: 'ACTIVE' },
                            include: {
                                inventory_lots: {
                                    select: { id: true, lotNo: true, type: true, availableWeightKg: true, reservedWeightKg: true, originId: true },
                                },
                            },
                        },
                    },
                },
                storekeeper: { select: { id: true, name: true } },
                reviewed_by: { select: { id: true, name: true } },
                delivery: {
                    include: {
                        users_delivery_records_driverIdTousers: { select: { id: true, name: true, phone: true } },
                        handover_discrepancies: { orderBy: { createdAt: 'desc' } },
                    },
                },
                revisions: {
                    orderBy: { revisionNumber: 'desc' },
                    include: { actor: { select: { id: true, name: true, role: true } } },
                },
                discrepancies: {
                    orderBy: { createdAt: 'desc' },
                    include: {
                        reported_by: { select: { id: true, name: true } },
                        resolved_by: { select: { id: true, name: true } },
                    },
                },
            },
        });
        items.sort((a, b) => {
            const urgDiff = (b.order?.isUrgent ? 1 : 0) - (a.order?.isUrgent ? 1 : 0);
            if (urgDiff !== 0)
                return urgDiff;
            return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        });
        return items;
    }
    async getFulfillmentById(id) {
        const item = await this.prisma.orderFulfillment.findUnique({
            where: { id },
            include: {
                order: {
                    include: {
                        customers: true,
                        order_line_items: {
                            include: {
                                coffee_origins: true,
                                package_sizes: true,
                                packing_materials: true,
                            },
                        },
                        inventory_reservations: {
                            where: { status: 'ACTIVE' },
                            include: { inventory_lots: { include: { warehouses: true, coffee_origins: true } } },
                        },
                    },
                },
                storekeeper: { select: { id: true, name: true, email: true } },
                reviewed_by: { select: { id: true, name: true, email: true } },
                delivery: {
                    include: {
                        users_delivery_records_driverIdTousers: { select: { id: true, name: true, phone: true } },
                        handover_discrepancies: {
                            orderBy: { createdAt: 'desc' },
                            include: {
                                reported_by: { select: { id: true, name: true } },
                                resolved_by: { select: { id: true, name: true } },
                            },
                        },
                    },
                },
                revisions: {
                    orderBy: { revisionNumber: 'desc' },
                    include: { actor: { select: { id: true, name: true, role: true } } },
                },
                discrepancies: {
                    orderBy: { createdAt: 'desc' },
                    include: {
                        reported_by: { select: { id: true, name: true } },
                        resolved_by: { select: { id: true, name: true } },
                    },
                },
            },
        });
        if (!item)
            throw new common_1.NotFoundException('Fulfillment record not found.');
        return item;
    }
    async getEligibleLotsForFulfillment(fulfillmentId) {
        const ful = await this.getFulfillmentById(fulfillmentId);
        const originIds = Array.from(new Set(ful.order.order_line_items.map((l) => l.originId)));
        const isGreen = ful.pathType === client_1.FulfillmentPathType.GREEN_DIRECT;
        const lots = await this.prisma.inventoryLot.findMany({
            where: {
                type: isGreen ? 'GREEN' : 'PACKED',
                originId: { in: originIds },
                isActive: true,
            },
            include: {
                coffee_origins: { select: { id: true, name: true, code: true } },
                warehouses: { select: { id: true, name: true, code: true } },
            },
            orderBy: { createdAt: 'asc' },
        });
        const reservedByLot = new Map();
        for (const r of ful.order.inventory_reservations) {
            reservedByLot.set(r.lotId, (reservedByLot.get(r.lotId) || 0) + Number(r.quantityKg || 0));
        }
        return lots.map((lot) => ({
            ...lot,
            reservedForThisOrderKg: Number((reservedByLot.get(lot.id) || 0).toFixed(2)),
            maxAllocatableForOrderKg: Number((Number(lot.availableWeightKg) + (reservedByLot.get(lot.id) || 0)).toFixed(2)),
        }));
    }
    async submitPreparation(fulfillmentId, storekeeperId, body, photoUrls = []) {
        const ful = await this.getFulfillmentById(fulfillmentId);
        const editableStatuses = [
            client_1.FulfillmentStatus.AWAITING_PREPARATION,
            client_1.FulfillmentStatus.PREPARATION_IN_PROGRESS,
            client_1.FulfillmentStatus.RETURNED_FOR_CORRECTION,
        ];
        if (!editableStatuses.includes(ful.status)) {
            throw new common_1.BadRequestException(`Cannot submit preparation in status "${ful.status}". Submitted preparations are immutable unless returned by Manager.`);
        }
        const bagCount = Number(body.bagCount);
        if (!Number.isInteger(bagCount) || bagCount < 1) {
            throw new common_1.BadRequestException('Number of bags/sacks must be at least 1.');
        }
        const gross = body.grossWeightKg !== undefined && body.grossWeightKg !== null ? Number(body.grossWeightKg) : null;
        const tare = body.tareWeightKg !== undefined && body.tareWeightKg !== null ? Number(body.tareWeightKg) : null;
        let net = Number(body.netWeightKg);
        if (gross !== null && tare !== null) {
            if (!Number.isFinite(gross) || gross <= 0 || !Number.isFinite(tare) || tare < 0) {
                throw new common_1.BadRequestException('Gross weight must be positive and tare weight cannot be negative.');
            }
            const computedNet = Number((gross - tare).toFixed(2));
            if (computedNet <= 0) {
                throw new common_1.BadRequestException('Net weight (Gross - Tare) must be greater than zero.');
            }
            if (Math.abs(computedNet - net) > 0.05) {
                net = computedNet;
            }
        }
        if (!Number.isFinite(net) || net <= 0) {
            throw new common_1.BadRequestException('Net weight must be greater than zero.');
        }
        const preparedQtyKg = Number(body.preparedQtyKg || net);
        if (!Number.isFinite(preparedQtyKg) || preparedQtyKg <= 0) {
            throw new common_1.BadRequestException('Prepared quantity must be greater than zero.');
        }
        if (!Array.isArray(body.lotAllocations) || body.lotAllocations.length === 0) {
            throw new common_1.BadRequestException('At least one eligible inventory lot must be selected.');
        }
        const totalAllocated = Number(body.lotAllocations.reduce((s, a) => s + Number(a.quantityKg || 0), 0).toFixed(2));
        if (Math.abs(totalAllocated - net) > 0.1) {
            throw new common_1.BadRequestException(`Total lot allocation (${totalAllocated} kg) must match Net Weight (${net} kg).`);
        }
        const allowedOriginIds = new Set(ful.order.order_line_items.map((l) => l.originId));
        const expectedType = ful.pathType === client_1.FulfillmentPathType.GREEN_DIRECT ? 'GREEN' : 'PACKED';
        return this.prisma.$transaction(async (tx) => {
            const existingReservations = await tx.inventoryReservation.findMany({
                where: { orderId: ful.orderId, status: 'ACTIVE' },
            });
            for (const res of existingReservations) {
                await tx.inventoryLot.update({
                    where: { id: res.lotId },
                    data: {
                        availableWeightKg: { increment: res.quantityKg },
                        reservedWeightKg: { decrement: res.quantityKg },
                    },
                });
                await tx.inventoryReservation.update({
                    where: { id: res.id },
                    data: { status: 'RELEASED' },
                });
            }
            const enrichedAllocations = [];
            for (const alloc of body.lotAllocations) {
                const qty = Number(alloc.quantityKg);
                if (!Number.isFinite(qty) || qty <= 0) {
                    throw new common_1.BadRequestException('Each lot allocation quantity must be positive.');
                }
                const lot = await tx.inventoryLot.findUnique({ where: { id: alloc.lotId } });
                if (!lot || !lot.isActive) {
                    throw new common_1.NotFoundException(`Inventory lot ${alloc.lotId} not found or inactive.`);
                }
                if (lot.type !== expectedType) {
                    throw new common_1.BadRequestException(`Lot ${lot.lotNo} is type ${lot.type}; expected ${expectedType}.`);
                }
                if (!allowedOriginIds.has(lot.originId)) {
                    throw new common_1.BadRequestException(`Lot ${lot.lotNo} does not match the ordered coffee origin.`);
                }
                const upd = await tx.inventoryLot.updateMany({
                    where: { id: lot.id, availableWeightKg: { gte: qty } },
                    data: {
                        availableWeightKg: { decrement: qty },
                        reservedWeightKg: { increment: qty },
                    },
                });
                if (upd.count === 0) {
                    throw new common_1.BadRequestException(`Insufficient available stock in lot ${lot.lotNo} for ${qty} kg (may be reserved by another concurrent order).`);
                }
                await tx.inventoryReservation.create({
                    data: {
                        lotId: lot.id,
                        orderId: ful.orderId,
                        quantityKg: qty,
                        packageCount: bagCount,
                        status: 'ACTIVE',
                    },
                });
                enrichedAllocations.push({
                    lotId: lot.id,
                    lotNo: lot.lotNo,
                    originId: lot.originId,
                    quantityKg: qty,
                });
            }
            const nextRevision = (ful.revisionCount || 0) + 1;
            const existingPhotos = Array.isArray(ful.prepPhotos) ? ful.prepPhotos : [];
            const combinedPhotos = photoUrls.length > 0 ? [...existingPhotos, ...photoUrls] : existingPhotos;
            const updated = await tx.orderFulfillment.update({
                where: { id: ful.id },
                data: {
                    status: client_1.FulfillmentStatus.SUBMITTED_FOR_REVIEW,
                    preparedQtyKg,
                    grossWeightKg: gross,
                    tareWeightKg: tare,
                    netWeightKg: net,
                    bagCount,
                    bagDetails: body.bagDetails?.trim() || null,
                    lotAllocations: enrichedAllocations,
                    prepNotes: body.notes?.trim() || null,
                    prepPhotos: combinedPhotos,
                    storekeeperId,
                    preparedAt: new Date(),
                    revisionCount: nextRevision,
                    returnReason: null,
                },
            });
            await tx.fulfillmentRevision.create({
                data: {
                    fulfillmentId: ful.id,
                    revisionNumber: nextRevision,
                    action: 'SUBMITTED',
                    actorId: storekeeperId,
                    preparedQtyKg,
                    grossWeightKg: gross,
                    tareWeightKg: tare,
                    netWeightKg: net,
                    bagCount,
                    bagDetails: body.bagDetails?.trim() || null,
                    lotAllocations: enrichedAllocations,
                    notes: body.notes?.trim() || null,
                    photos: combinedPhotos,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: storekeeperId,
                    action: 'UPDATE',
                    entityType: 'OrderFulfillment',
                    entityId: ful.id,
                    entityNo: ful.fulfillmentNo,
                    newValues: {
                        status: client_1.FulfillmentStatus.SUBMITTED_FOR_REVIEW,
                        netWeightKg: net,
                        bagCount,
                        lots: enrichedAllocations,
                    },
                    notes: `Storekeeper submitted preparation for ${ful.order.orderNo}: ${net} kg across ${bagCount} bag(s)`,
                },
            });
            await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.APPROVAL, `Preparation Submitted for Review — ${ful.order.orderNo}`, `Storekeeper weighed and prepared ${net} kg (${bagCount} bags) for ${ful.order.orderNo}. Review and approve for dispatch.`, 'OrderFulfillment', ful.id);
            return updated;
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async reviewPreparation(fulfillmentId, managerId, body) {
        const ful = await this.getFulfillmentById(fulfillmentId);
        if (ful.status !== client_1.FulfillmentStatus.SUBMITTED_FOR_REVIEW) {
            throw new common_1.BadRequestException(`Only preparations in SUBMITTED_FOR_REVIEW can be reviewed (current: ${ful.status}).`);
        }
        if (ful.storekeeperId && ful.storekeeperId === managerId) {
            throw new common_1.ForbiddenException('You cannot review or approve your own preparation submission.');
        }
        if ((body.decision === 'RETURN' || body.decision === 'REJECT') && (!body.reason || body.reason.trim().length < 3)) {
            throw new common_1.BadRequestException('A clear reason is mandatory when returning or rejecting a preparation.');
        }
        return this.prisma.$transaction(async (tx) => {
            if (body.decision === 'APPROVE') {
                const claim = await tx.orderFulfillment.updateMany({
                    where: { id: ful.id, status: client_1.FulfillmentStatus.SUBMITTED_FOR_REVIEW },
                    data: {
                        status: client_1.FulfillmentStatus.PREPARATION_APPROVED,
                        reviewedById: managerId,
                        reviewedAt: new Date(),
                        approvedAt: new Date(),
                    },
                });
                if (claim.count === 0) {
                    throw new common_1.ConflictException('Preparation has already been reviewed.');
                }
                await tx.fulfillmentRevision.create({
                    data: {
                        fulfillmentId: ful.id,
                        revisionNumber: ful.revisionCount,
                        action: 'APPROVED',
                        actorId: managerId,
                        preparedQtyKg: ful.preparedQtyKg,
                        grossWeightKg: ful.grossWeightKg,
                        tareWeightKg: ful.tareWeightKg,
                        netWeightKg: ful.netWeightKg,
                        bagCount: ful.bagCount,
                        lotAllocations: ful.lotAllocations,
                        reason: body.reason?.trim() || 'Approved for dispatch assignment',
                    },
                });
                await tx.auditLog.create({
                    data: {
                        userId: managerId,
                        action: 'APPROVE',
                        entityType: 'OrderFulfillment',
                        entityId: ful.id,
                        entityNo: ful.fulfillmentNo,
                        newValues: { status: client_1.FulfillmentStatus.PREPARATION_APPROVED },
                    },
                });
                await tx.notification.updateMany({
                    where: { entityType: 'OrderFulfillment', entityId: ful.id, isRead: false },
                    data: { isRead: true, readAt: new Date() },
                });
                if (ful.storekeeperId) {
                    await tx.notification.create({
                        data: {
                            userId: ful.storekeeperId,
                            type: client_1.NotificationType.APPROVAL,
                            title: `Preparation Approved — ${ful.order.orderNo}`,
                            message: `Manager approved your preparation (${ful.netWeightKg} kg) for ${ful.order.orderNo}. Awaiting driver assignment.`,
                            entityType: 'OrderFulfillment',
                            entityId: ful.id,
                        },
                    });
                }
                return tx.orderFulfillment.findUnique({ where: { id: ful.id } });
            }
            if (body.decision === 'RETURN') {
                const updated = await tx.orderFulfillment.update({
                    where: { id: ful.id },
                    data: {
                        status: client_1.FulfillmentStatus.RETURNED_FOR_CORRECTION,
                        reviewedById: managerId,
                        reviewedAt: new Date(),
                        returnReason: body.reason.trim(),
                    },
                });
                await tx.fulfillmentRevision.create({
                    data: {
                        fulfillmentId: ful.id,
                        revisionNumber: ful.revisionCount,
                        action: 'RETURNED',
                        actorId: managerId,
                        preparedQtyKg: ful.preparedQtyKg,
                        netWeightKg: ful.netWeightKg,
                        bagCount: ful.bagCount,
                        reason: body.reason.trim(),
                    },
                });
                await tx.auditLog.create({
                    data: {
                        userId: managerId,
                        action: 'REJECT',
                        entityType: 'OrderFulfillment',
                        entityId: ful.id,
                        entityNo: ful.fulfillmentNo,
                        newValues: { status: client_1.FulfillmentStatus.RETURNED_FOR_CORRECTION, reason: body.reason.trim() },
                    },
                });
                if (ful.storekeeperId) {
                    await tx.notification.create({
                        data: {
                            userId: ful.storekeeperId,
                            type: client_1.NotificationType.APPROVAL,
                            title: `Preparation Returned for Correction — ${ful.order.orderNo}`,
                            message: `Manager returned preparation for ${ful.order.orderNo}: ${body.reason.trim()}`,
                            entityType: 'OrderFulfillment',
                            entityId: ful.id,
                        },
                    });
                }
                return updated;
            }
            const activeRes = await tx.inventoryReservation.findMany({
                where: { orderId: ful.orderId, status: 'ACTIVE' },
            });
            for (const r of activeRes) {
                await tx.inventoryLot.update({
                    where: { id: r.lotId },
                    data: {
                        availableWeightKg: { increment: r.quantityKg },
                        reservedWeightKg: { decrement: r.quantityKg },
                    },
                });
                await tx.inventoryReservation.update({
                    where: { id: r.id },
                    data: { status: 'RELEASED' },
                });
            }
            const rejected = await tx.orderFulfillment.update({
                where: { id: ful.id },
                data: {
                    status: client_1.FulfillmentStatus.CANCELLED,
                    reviewedById: managerId,
                    reviewedAt: new Date(),
                    returnReason: body.reason.trim(),
                },
            });
            await tx.order.update({
                where: { id: ful.orderId },
                data: { status: client_1.OrderStatus.CANCELLED, cancellationReason: body.reason.trim(), cancelledAt: new Date() },
            });
            await this.notifyCustomerTx(tx, {
                customerId: ful.order.customerId,
                type: client_1.NotificationType.ORDER,
                priority: 'HIGH',
                actionRequired: false,
                category: 'ORDERS',
                dedupeKey: `cust-order-cancelled-${ful.orderId}`,
                title: `Order Cancelled — ${ful.order.orderNo}`,
                message: `Your order ${ful.order.orderNo} was cancelled during fulfillment review. Reason: ${body.reason.trim()}`,
                entityType: 'Order',
                entityId: ful.orderId,
            });
            await tx.auditLog.create({
                data: {
                    userId: managerId,
                    action: 'REJECT',
                    entityType: 'OrderFulfillment',
                    entityId: ful.id,
                    entityNo: ful.fulfillmentNo,
                    newValues: { status: client_1.FulfillmentStatus.CANCELLED, reason: body.reason.trim() },
                },
            });
            return rejected;
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 30000 });
    }
    parseScheduledDate(raw, fallback) {
        if (!raw || !String(raw).trim())
            return fallback ?? null;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 2000 || d.getUTCFullYear() > 2100) {
            throw new common_1.BadRequestException('Invalid scheduled delivery date. Please enter a valid date between year 2000 and 2100.');
        }
        return d;
    }
    async assignDriver(fulfillmentId, managerId, body) {
        if (!body?.driverId) {
            throw new common_1.BadRequestException('Please select an eligible Delivery Person.');
        }
        const ful = await this.getFulfillmentById(fulfillmentId);
        const parsedScheduledDate = this.parseScheduledDate(body.scheduledDate, ful.order?.deliveryDate || null);
        if (ful.delivery) {
            if (ful.delivery.driverId === body.driverId) {
                return { ...ful.delivery, alreadyAssigned: true };
            }
            throw new common_1.ConflictException(`Delivery ${ful.delivery.deliveryNo} is already assigned to another driver. Use Reassign Driver to change the driver.`);
        }
        if (ful.status !== client_1.FulfillmentStatus.PREPARATION_APPROVED) {
            throw new common_1.BadRequestException(`Delivery Person can only be assigned after preparation is approved (current: ${ful.status}).`);
        }
        const driver = await this.prisma.user.findFirst({
            where: { id: body.driverId, role: client_1.UserRole.DELIVERY_DRIVER, status: 'ACTIVE' },
        });
        if (!driver) {
            throw new common_1.BadRequestException('Selected Delivery Person is invalid or inactive.');
        }
        const manager = await this.prisma.user.findUnique({
            where: { id: managerId },
            select: { name: true },
        });
        const declaredWeightKg = Number(ful.netWeightKg ?? ful.preparedQtyKg ?? ful.orderedQtyKg);
        const destination = body.deliveryAddress?.trim() || ful.order.deliveryAddress || ful.order.customers?.address || 'Customer Address';
        return this.prisma.$transaction(async (tx) => {
            const existingDel = await tx.deliveryRecord.findUnique({ where: { orderId: ful.orderId } });
            if (existingDel) {
                if (existingDel.driverId === driver.id) {
                    return { ...existingDel, alreadyAssigned: true };
                }
                throw new common_1.ConflictException(`Delivery ${existingDel.deliveryNo} already exists for this order.`);
            }
            const yr = new Date().getFullYear();
            const prefix = `DEL-${yr}-`;
            const lastDel = await tx.deliveryRecord.findFirst({
                where: { deliveryNo: { startsWith: prefix } },
                orderBy: { deliveryNo: 'desc' },
                select: { deliveryNo: true },
            });
            let seq = lastDel ? (parseInt(lastDel.deliveryNo.replace(prefix, ''), 10) || 0) + 1 : 1;
            let deliveryNo = `${prefix}${String(seq).padStart(4, '0')}`;
            while (await tx.deliveryRecord.findUnique({ where: { deliveryNo } })) {
                seq++;
                deliveryNo = `${prefix}${String(seq).padStart(4, '0')}`;
            }
            const delivery = await tx.deliveryRecord.create({
                data: {
                    deliveryNo,
                    orderId: ful.orderId,
                    fulfillmentId: ful.id,
                    driverId: driver.id,
                    vehicleNo: body.vehicleNo?.trim() || null,
                    scheduledDate: parsedScheduledDate,
                    deliveryAddress: destination,
                    recipientName: ful.order.customers?.contactPerson || ful.order.customers?.name || null,
                    declaredWeightKg,
                    handoverStatus: client_1.HandoverStatus.PENDING,
                    customerAcceptanceStatus: client_1.CustomerAcceptanceStatus.PENDING,
                    notes: body.notes?.trim() || null,
                    status: 'ASSIGNED',
                },
                include: {
                    orders: { select: { orderNo: true, customers: { select: { name: true } } } },
                    users_delivery_records_driverIdTousers: { select: { id: true, name: true, phone: true } },
                },
            });
            await tx.orderFulfillment.update({
                where: { id: ful.id },
                data: { status: client_1.FulfillmentStatus.DRIVER_ASSIGNED },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerId,
                    action: 'CREATE',
                    entityType: 'DeliveryAssignment',
                    entityId: delivery.id,
                    entityNo: delivery.deliveryNo,
                    newValues: {
                        driverId: driver.id,
                        driverName: driver.name,
                        vehicleNo: delivery.vehicleNo,
                        scheduledDate: parsedScheduledDate,
                        declaredWeightKg,
                    },
                },
            });
            const dedupeKey = `delivery-assigned-${delivery.id}-${driver.id}`;
            await tx.notification.create({
                data: {
                    userId: driver.id,
                    type: client_1.NotificationType.DELIVERY,
                    priority: ful.order.isUrgent ? 'CRITICAL' : 'HIGH',
                    actionRequired: true,
                    category: 'DELIVERY',
                    dedupeKey,
                    title: `New Delivery Assigned — ${ful.order.orderNo}`,
                    message: `${manager?.name || 'Manager'} assigned you ${deliveryNo} for ${ful.order.customers?.name || 'Customer'} (${declaredWeightKg} kg) → ${destination}${delivery.vehicleNo ? ` · Vehicle ${delivery.vehicleNo}` : ''}. Verify handover weight with Storekeeper.`,
                    entityType: 'DeliveryRecord',
                    entityId: delivery.id,
                },
            });
            if (ful.storekeeperId) {
                await tx.notification.create({
                    data: {
                        userId: ful.storekeeperId,
                        type: client_1.NotificationType.DELIVERY,
                        actionRequired: true,
                        category: 'DELIVERY',
                        dedupeKey: `sk-driver-assigned-${delivery.id}-${driver.id}`,
                        title: `Delivery Person Assigned — ${ful.order.orderNo}`,
                        message: `${driver.name} is assigned to pick up ${ful.order.orderNo} (${declaredWeightKg} kg). Proceed with physical handover.`,
                        entityType: 'OrderFulfillment',
                        entityId: ful.id,
                    },
                });
            }
            await this.notifyCustomerTx(tx, {
                customerId: ful.order.customerId,
                type: client_1.NotificationType.DELIVERY,
                priority: 'MEDIUM',
                actionRequired: false,
                category: 'DELIVERY',
                dedupeKey: `cust-delivery-assigned-${ful.orderId}`,
                title: `Delivery Scheduled — ${ful.order.orderNo}`,
                message: `Delivery ${deliveryNo} for your order ${ful.order.orderNo} (${declaredWeightKg} kg) has been assigned${parsedScheduledDate ? ` for ${parsedScheduledDate.toLocaleDateString()}` : ''}.`,
                entityType: 'Order',
                entityId: ful.orderId,
            });
            return delivery;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async reassignDriver(fulfillmentId, managerId, body) {
        if (!body?.driverId) {
            throw new common_1.BadRequestException('Please select an eligible Delivery Person.');
        }
        const ful = await this.getFulfillmentById(fulfillmentId);
        if (!ful.delivery) {
            return this.assignDriver(fulfillmentId, managerId, body);
        }
        if (ful.delivery.status !== 'ASSIGNED' || ful.delivery.handoverStatus !== client_1.HandoverStatus.PENDING) {
            throw new common_1.BadRequestException(`Cannot reassign delivery ${ful.delivery.deliveryNo} once handover is ${ful.delivery.handoverStatus} or status is ${ful.delivery.status}.`);
        }
        const parsedScheduledDate = this.parseScheduledDate(body.scheduledDate, ful.delivery.scheduledDate || null);
        const driver = await this.prisma.user.findFirst({
            where: { id: body.driverId, role: client_1.UserRole.DELIVERY_DRIVER, status: 'ACTIVE' },
        });
        if (!driver) {
            throw new common_1.BadRequestException('Selected Delivery Person is invalid or inactive.');
        }
        const previousDriverId = ful.delivery.driverId;
        const manager = await this.prisma.user.findUnique({ where: { id: managerId }, select: { name: true } });
        const destination = body.deliveryAddress?.trim() || ful.delivery.deliveryAddress || ful.order.deliveryAddress || 'Customer Address';
        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.deliveryRecord.update({
                where: { id: ful.delivery.id },
                data: {
                    driverId: driver.id,
                    vehicleNo: body.vehicleNo?.trim() ?? ful.delivery.vehicleNo,
                    scheduledDate: parsedScheduledDate,
                    deliveryAddress: destination,
                    notes: body.notes?.trim() ?? ful.delivery.notes,
                },
                include: {
                    orders: { select: { orderNo: true, customers: { select: { name: true } } } },
                    users_delivery_records_driverIdTousers: { select: { id: true, name: true, phone: true } },
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerId,
                    action: 'UPDATE',
                    entityType: 'DeliveryAssignment',
                    entityId: updated.id,
                    entityNo: updated.deliveryNo,
                    oldValues: { driverId: previousDriverId },
                    newValues: { driverId: driver.id, driverName: driver.name, vehicleNo: updated.vehicleNo },
                },
            });
            if (previousDriverId && previousDriverId !== driver.id) {
                await tx.notification.updateMany({
                    where: { userId: previousDriverId, entityType: 'DeliveryRecord', entityId: updated.id, isRead: false },
                    data: { isRead: true, readAt: new Date() },
                });
            }
            await tx.notification.create({
                data: {
                    userId: driver.id,
                    type: client_1.NotificationType.DELIVERY,
                    priority: 'HIGH',
                    actionRequired: true,
                    category: 'DELIVERY',
                    title: `Delivery Assigned — ${ful.order.orderNo}`,
                    message: `${manager?.name || 'Manager'} assigned you ${updated.deliveryNo} for ${ful.order.customers?.name || 'Customer'} (${updated.declaredWeightKg ?? ful.orderedQtyKg} kg) → ${destination}.`,
                    entityType: 'DeliveryRecord',
                    entityId: updated.id,
                },
            });
            return updated;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async getDriverDeliveries(driverId) {
        return this.prisma.deliveryRecord.findMany({
            where: { driverId },
            orderBy: { createdAt: 'desc' },
            include: {
                orders: {
                    select: {
                        id: true,
                        orderNo: true,
                        status: true,
                        deliveryAddress: true,
                        customerInstructions: true,
                        customers: { select: { id: true, name: true, phone: true, address: true, city: true } },
                        order_line_items: {
                            include: {
                                coffee_origins: { select: { id: true, name: true, code: true } },
                                package_sizes: { select: { id: true, name: true, weightKg: true } },
                            },
                        },
                    },
                },
                fulfillment: {
                    include: {
                        storekeeper: { select: { id: true, name: true } },
                    },
                },
                handover_discrepancies: {
                    orderBy: { createdAt: 'desc' },
                },
            },
        });
    }
    async confirmHandover(deliveryId, driverId, body, photoUrl) {
        const d = await this.prisma.deliveryRecord.findUnique({
            where: { id: deliveryId },
            include: {
                orders: { include: { customers: true } },
                fulfillment: true,
            },
        });
        if (!d)
            throw new common_1.NotFoundException('Delivery record not found.');
        if (d.driverId !== driverId) {
            throw new common_1.ForbiddenException('You can only confirm handover for deliveries assigned to you.');
        }
        if (d.status !== 'ASSIGNED') {
            throw new common_1.BadRequestException(`Handover can only be recorded while delivery is ASSIGNED (current: ${d.status}).`);
        }
        if (d.handoverStatus !== client_1.HandoverStatus.PENDING) {
            throw new common_1.BadRequestException(`Handover has already been recorded (status: ${d.handoverStatus}).`);
        }
        const received = Number(body.receivedWeightKg);
        if (!Number.isFinite(received) || received <= 0) {
            throw new common_1.BadRequestException('Please enter your actual physically received weight in kg.');
        }
        const declared = Number(d.declaredWeightKg ?? d.fulfillment?.netWeightKg ?? 0);
        const diff = Number((received - declared).toFixed(2));
        const isMatch = Math.abs(diff) <= 0.05;
        return this.prisma.$transaction(async (tx) => {
            if (isMatch) {
                const updated = await tx.deliveryRecord.update({
                    where: { id: d.id },
                    data: {
                        driverReceivedWeightKg: received,
                        handoverStatus: client_1.HandoverStatus.CONFIRMED,
                        handoverConfirmedAt: new Date(),
                        handoverNotes: body.notes?.trim() || null,
                        handoverPhotoUrl: photoUrl || null,
                    },
                });
                if (d.fulfillmentId) {
                    await tx.orderFulfillment.update({
                        where: { id: d.fulfillmentId },
                        data: { status: client_1.FulfillmentStatus.HANDOVER_CONFIRMED },
                    });
                }
                await tx.auditLog.create({
                    data: {
                        userId: driverId,
                        action: 'UPDATE',
                        entityType: 'DeliveryHandover',
                        entityId: d.id,
                        entityNo: d.deliveryNo,
                        newValues: { declaredWeightKg: declared, receivedWeightKg: received, handoverStatus: 'CONFIRMED' },
                    },
                });
                if (d.fulfillment?.storekeeperId) {
                    await tx.notification.create({
                        data: {
                            userId: d.fulfillment.storekeeperId,
                            type: client_1.NotificationType.DELIVERY,
                            title: `Handover Confirmed — ${d.orders.orderNo}`,
                            message: `Delivery Person confirmed receipt of ${received} kg matching your declared ${declared} kg.`,
                            entityType: 'DeliveryRecord',
                            entityId: d.id,
                        },
                    });
                }
                await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.DELIVERY, `Handover Confirmed — ${d.orders.orderNo}`, `Driver confirmed custody of ${received} kg for ${d.orders.orderNo}.`, 'DeliveryRecord', d.id);
                return { match: true, delivery: updated };
            }
            const count = await tx.handoverDiscrepancy.count();
            let seq = count + 1;
            const yr = new Date().getFullYear();
            let discrepancyNo = `DISC-${yr}-${String(seq).padStart(4, '0')}`;
            while (await tx.handoverDiscrepancy.findUnique({ where: { discrepancyNo } })) {
                seq++;
                discrepancyNo = `DISC-${yr}-${String(seq).padStart(4, '0')}`;
            }
            const updatedDelivery = await tx.deliveryRecord.update({
                where: { id: d.id },
                data: {
                    driverReceivedWeightKg: received,
                    handoverStatus: client_1.HandoverStatus.DISPUTED,
                    handoverConfirmedAt: new Date(),
                    handoverNotes: body.notes?.trim() || null,
                    handoverPhotoUrl: photoUrl || null,
                },
            });
            if (d.fulfillmentId) {
                await tx.orderFulfillment.update({
                    where: { id: d.fulfillmentId },
                    data: { status: client_1.FulfillmentStatus.HANDOVER_DISPUTED },
                });
            }
            const discrepancy = await tx.handoverDiscrepancy.create({
                data: {
                    discrepancyNo,
                    deliveryId: d.id,
                    orderId: d.orderId,
                    fulfillmentId: d.fulfillmentId,
                    declaredWeightKg: declared,
                    receivedWeightKg: received,
                    differenceKg: diff,
                    reportedById: driverId,
                    explanation: body.notes?.trim() || null,
                    evidenceUrl: photoUrl || null,
                    status: client_1.DiscrepancyStatus.OPEN,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: driverId,
                    action: 'CREATE',
                    entityType: 'HandoverDiscrepancy',
                    entityId: discrepancy.id,
                    entityNo: discrepancyNo,
                    newValues: { declaredWeightKg: declared, receivedWeightKg: received, differenceKg: diff },
                },
            });
            if (d.fulfillment?.storekeeperId) {
                await tx.notification.create({
                    data: {
                        userId: d.fulfillment.storekeeperId,
                        type: client_1.NotificationType.DELIVERY,
                        title: `Handover Discrepancy — ${d.orders.orderNo}`,
                        message: `Delivery Person reported ${received} kg vs your declared ${declared} kg (diff: ${diff} kg). Delivery blocked pending Manager resolution.`,
                        entityType: 'HandoverDiscrepancy',
                        entityId: discrepancy.id,
                    },
                });
            }
            await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.DELIVERY, `Handover Discrepancy — ${d.orders.orderNo}`, `Declared ${declared} kg vs Driver received ${received} kg (${diff} kg). Investigation & resolution required.`, 'HandoverDiscrepancy', discrepancy.id);
            return { match: false, delivery: updatedDelivery, discrepancy };
        }, { maxWait: 10000, timeout: 30000 });
    }
    async resolveDiscrepancy(discrepancyId, managerId, body) {
        if (!body.reason || body.reason.trim().length < 5) {
            throw new common_1.BadRequestException('A mandatory resolution reason (at least 5 characters) is required.');
        }
        const disc = await this.prisma.handoverDiscrepancy.findUnique({
            where: { id: discrepancyId },
            include: { delivery: true, fulfillment: { include: { order: true } } },
        });
        if (!disc)
            throw new common_1.NotFoundException('Handover discrepancy not found.');
        if (disc.status !== client_1.DiscrepancyStatus.OPEN) {
            throw new common_1.BadRequestException('This discrepancy has already been resolved.');
        }
        const authorizedQty = body.authorizedQtyKg !== undefined && body.authorizedQtyKg !== null
            ? Number(body.authorizedQtyKg)
            : body.outcome === 'RECOUNT_CONFIRMED'
                ? disc.declaredWeightKg
                : disc.receivedWeightKg;
        if (!Number.isFinite(authorizedQty) || authorizedQty <= 0) {
            throw new common_1.BadRequestException('Authorized quantity must be greater than zero.');
        }
        return this.prisma.$transaction(async (tx) => {
            const resolved = await tx.handoverDiscrepancy.update({
                where: { id: disc.id },
                data: {
                    status: client_1.DiscrepancyStatus.RESOLVED,
                    resolvedById: managerId,
                    resolvedAt: new Date(),
                    resolutionOutcome: body.outcome,
                    authorizedQtyKg: authorizedQty,
                    resolutionReason: body.reason.trim(),
                    resolutionNotes: body.notes?.trim() || null,
                },
            });
            await tx.deliveryRecord.update({
                where: { id: disc.deliveryId },
                data: {
                    handoverStatus: client_1.HandoverStatus.RESOLVED,
                    declaredWeightKg: authorizedQty,
                },
            });
            await tx.orderFulfillment.update({
                where: { id: disc.fulfillmentId },
                data: { status: client_1.FulfillmentStatus.HANDOVER_CONFIRMED },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerId,
                    action: 'APPROVE',
                    entityType: 'HandoverDiscrepancy',
                    entityId: disc.id,
                    entityNo: disc.discrepancyNo,
                    oldValues: {
                        declaredWeightKg: disc.declaredWeightKg,
                        receivedWeightKg: disc.receivedWeightKg,
                        differenceKg: disc.differenceKg,
                    },
                    newValues: {
                        status: client_1.DiscrepancyStatus.RESOLVED,
                        outcome: body.outcome,
                        authorizedQtyKg: authorizedQty,
                        reason: body.reason.trim(),
                    },
                },
            });
            await tx.notification.updateMany({
                where: { entityType: 'HandoverDiscrepancy', entityId: disc.id, isRead: false },
                data: { isRead: true, readAt: new Date() },
            });
            const notifyUserIds = [disc.delivery.driverId, disc.fulfillment.storekeeperId].filter(Boolean);
            if (notifyUserIds.length > 0) {
                await tx.notification.createMany({
                    data: notifyUserIds.map((uid) => ({
                        userId: uid,
                        type: client_1.NotificationType.DELIVERY,
                        title: `Discrepancy Resolved — ${disc.fulfillment.order.orderNo}`,
                        message: `Manager resolved ${disc.discrepancyNo} (${body.outcome}, authorized ${authorizedQty} kg): ${body.reason.trim()}`,
                        entityType: 'HandoverDiscrepancy',
                        entityId: disc.id,
                    })),
                });
            }
            return resolved;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async startDelivery(deliveryId, driverId) {
        const d = await this.prisma.deliveryRecord.findUnique({
            where: { id: deliveryId },
            include: {
                orders: true,
                handover_discrepancies: { where: { status: client_1.DiscrepancyStatus.OPEN } },
            },
        });
        if (!d)
            throw new common_1.NotFoundException('Delivery record not found.');
        if (d.driverId !== driverId) {
            throw new common_1.ForbiddenException('You can only start deliveries assigned to you.');
        }
        if (d.orders.status === client_1.OrderStatus.CANCELLED) {
            throw new common_1.BadRequestException('Cannot start delivery for a cancelled order.');
        }
        if (d.status !== 'ASSIGNED') {
            throw new common_1.BadRequestException(`Cannot start delivery in status ${d.status}.`);
        }
        if (d.handoverStatus !== client_1.HandoverStatus.CONFIRMED &&
            d.handoverStatus !== client_1.HandoverStatus.RESOLVED) {
            throw new common_1.BadRequestException('Physical custody handover confirmation is required before starting delivery.');
        }
        if (d.handover_discrepancies.length > 0) {
            throw new common_1.BadRequestException('Delivery is blocked until the open handover discrepancy is resolved by Manager.');
        }
        return this.prisma.$transaction(async (tx) => {
            const claim = await tx.deliveryRecord.updateMany({
                where: { id: d.id, status: 'ASSIGNED' },
                data: { status: 'OUT_FOR_DELIVERY', pickedUpAt: new Date() },
            });
            if (claim.count === 0) {
                throw new common_1.ConflictException('Delivery has already been started.');
            }
            await tx.order.update({
                where: { id: d.orderId },
                data: { status: client_1.OrderStatus.OUT_FOR_DELIVERY },
            });
            if (d.fulfillmentId) {
                await tx.orderFulfillment.update({
                    where: { id: d.fulfillmentId },
                    data: { status: client_1.FulfillmentStatus.IN_TRANSIT },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId: driverId,
                    action: 'UPDATE',
                    entityType: 'DeliveryRecord',
                    entityId: d.id,
                    entityNo: d.deliveryNo,
                    newValues: { status: 'OUT_FOR_DELIVERY', confirmedQtyKg: d.declaredWeightKg },
                },
            });
            await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.DELIVERY, `Delivery Started — ${d.orders.orderNo}`, `Delivery ${d.deliveryNo} (${d.declaredWeightKg} kg) is now IN_TRANSIT.`, 'DeliveryRecord', d.id);
            await this.notifyCustomerTx(tx, {
                customerId: d.orders.customerId,
                type: client_1.NotificationType.DELIVERY,
                priority: 'HIGH',
                actionRequired: false,
                category: 'DELIVERY',
                dedupeKey: `cust-order-out-for-delivery-${d.orderId}`,
                title: `Order Out for Delivery — ${d.orders.orderNo}`,
                message: `Your order ${d.orders.orderNo} (Delivery ${d.deliveryNo}, ${d.declaredWeightKg ?? ''} kg) is now out for delivery to ${d.deliveryAddress || d.orders.deliveryAddress || 'your delivery address'}.`,
                entityType: 'Order',
                entityId: d.orderId,
            });
            return tx.deliveryRecord.findUnique({ where: { id: d.id } });
        }, { maxWait: 10000, timeout: 30000 });
    }
    async submitPod(deliveryId, driverId, body, podFileUrl) {
        const d = await this.prisma.deliveryRecord.findUnique({
            where: { id: deliveryId },
            include: { orders: { include: { customers: { include: { portal_users: { select: { id: true } } } } } } },
        });
        if (!d)
            throw new common_1.NotFoundException('Delivery record not found.');
        if (d.driverId !== driverId) {
            throw new common_1.ForbiddenException('You can only complete deliveries assigned to you.');
        }
        if (d.status !== 'OUT_FOR_DELIVERY') {
            throw new common_1.BadRequestException(`Delivery must be IN_TRANSIT / OUT_FOR_DELIVERY to submit POD (current: ${d.status}).`);
        }
        const recipientName = (body.recipientName || '').trim();
        if (!recipientName) {
            throw new common_1.BadRequestException('Customer receiver name is required for Proof of Delivery.');
        }
        if (!body.signatureData && !podFileUrl) {
            throw new common_1.BadRequestException('Proof of Delivery requires either a customer signature or a signed receiving document/photo.');
        }
        const deliveredQtyKg = Number(body.deliveredQtyKg ?? d.declaredWeightKg ?? 0);
        return this.prisma.$transaction(async (tx) => {
            const reservations = await tx.inventoryReservation.findMany({
                where: { orderId: d.orderId, status: 'ACTIVE' },
                include: { inventory_lots: true },
            });
            for (const res of reservations) {
                const lot = res.inventory_lots;
                const newTotal = Math.max(0, Number((lot.totalWeightKg - res.quantityKg).toFixed(2)));
                const newReserved = Math.max(0, Number((lot.reservedWeightKg - res.quantityKg).toFixed(2)));
                await tx.inventoryLot.update({
                    where: { id: lot.id },
                    data: { totalWeightKg: newTotal, reservedWeightKg: newReserved },
                });
                await tx.inventoryReservation.update({
                    where: { id: res.id },
                    data: { status: 'CONSUMED' },
                });
                await tx.inventoryLedger.create({
                    data: {
                        lotId: lot.id,
                        type: 'OUT',
                        quantity: res.quantityKg,
                        balanceAfter: newTotal,
                        reference: d.deliveryNo,
                        notes: `POD delivery ${d.deliveryNo} for ${d.orders.orderNo}`,
                    },
                });
            }
            const updatedDelivery = await tx.deliveryRecord.update({
                where: { id: d.id },
                data: {
                    status: 'DELIVERED',
                    deliveredAt: new Date(),
                    podSubmittedAt: new Date(),
                    recipientName,
                    deliveredQtyKg,
                    podSignatureData: body.signatureData || null,
                    podDocumentUrl: podFileUrl || null,
                    podPhotoUrl: podFileUrl || null,
                    podNotes: body.notes?.trim() || null,
                    verifiedById: driverId,
                    verifiedAt: new Date(),
                    customerAcceptanceStatus: client_1.CustomerAcceptanceStatus.PENDING,
                },
            });
            await tx.order.update({
                where: { id: d.orderId },
                data: { status: client_1.OrderStatus.DELIVERED },
            });
            if (d.fulfillmentId) {
                await tx.orderFulfillment.update({
                    where: { id: d.fulfillmentId },
                    data: { status: client_1.FulfillmentStatus.POD_SUBMITTED },
                });
            }
            const existingRec = await tx.customerReceivable.findUnique({ where: { orderId: d.orderId } });
            if (!existingRec) {
                const count = await tx.customerReceivable.count();
                let seq = count + 1;
                const yr = new Date().getFullYear();
                let invoiceNo = `INV-${yr}-${String(seq).padStart(4, '0')}`;
                while (await tx.customerReceivable.findUnique({ where: { invoiceNo } })) {
                    seq++;
                    invoiceNo = `INV-${yr}-${String(seq).padStart(4, '0')}`;
                }
                const termsDays = d.orders.customers?.paymentTermsDays || 30;
                await tx.customerReceivable.create({
                    data: {
                        invoiceNo,
                        orderId: d.orderId,
                        customerId: d.orders.customerId,
                        totalAmount: d.orders.totalAmount,
                        paidAmount: 0,
                        balance: d.orders.totalAmount,
                        status: client_1.PaymentStatus.UNPAID,
                        dueDate: new Date(Date.now() + termsDays * 86400000),
                    },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId: driverId,
                    action: 'UPDATE',
                    entityType: 'DeliveryPOD',
                    entityId: d.id,
                    entityNo: d.deliveryNo,
                    newValues: { recipientName, deliveredQtyKg, status: 'DELIVERED', customerAcceptanceStatus: 'PENDING' },
                },
            });
            const deliveredAtLabel = updatedDelivery.deliveredAt
                ? new Date(updatedDelivery.deliveredAt).toLocaleString()
                : new Date().toLocaleString();
            await this.notifyCustomerTx(tx, {
                customerId: d.orders.customerId,
                type: client_1.NotificationType.DELIVERY,
                priority: 'HIGH',
                actionRequired: true,
                category: 'DELIVERY',
                dedupeKey: `cust-order-delivered-${d.orderId}`,
                title: `Order Delivered — ${d.orders.orderNo} (POD Confirmed)`,
                message: `Your order ${d.orders.orderNo} was delivered on ${deliveredAtLabel} (Delivery ${d.deliveryNo}, ${deliveredQtyKg} kg, received by ${recipientName}). Please review Proof of Delivery and confirm receipt in your portal.`,
                entityType: 'Order',
                entityId: d.orderId,
            });
            await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.DELIVERY, `POD Submitted — ${d.orders.orderNo}`, `Driver submitted POD for ${d.orders.orderNo} (receiver: ${recipientName}). Awaiting Customer acceptance.`, 'DeliveryRecord', d.id);
            return updatedDelivery;
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async verifyCustomerOrderOwnership(customerUserId, orderId) {
        const user = await this.prisma.user.findUnique({
            where: { id: customerUserId },
            select: { id: true, role: true, portal_customer_id: true },
        });
        if (!user || user.role !== client_1.UserRole.CUSTOMER || !user.portal_customer_id) {
            throw new common_1.ForbiddenException('Customer portal authentication required.');
        }
        const order = await this.prisma.order.findFirst({
            where: { id: orderId, customerId: user.portal_customer_id },
            include: {
                customers: true,
                delivery_records: true,
                fulfillment: true,
                customer_receivables: true,
                payment_submissions: { orderBy: { createdAt: 'desc' } },
            },
        });
        if (!order) {
            throw new common_1.NotFoundException('Order not found for your customer account.');
        }
        return { user, order };
    }
    async customerAcceptDelivery(orderId, customerUserId, body) {
        const { order } = await this.verifyCustomerOrderOwnership(customerUserId, orderId);
        const del = order.delivery_records;
        if (!del || del.status !== 'DELIVERED') {
            throw new common_1.BadRequestException('Delivery Proof of Delivery must be submitted before customer acceptance.');
        }
        if (del.customerAcceptanceStatus === client_1.CustomerAcceptanceStatus.ACCEPTED) {
            throw new common_1.BadRequestException('Delivery has already been accepted.');
        }
        if (del.customerAcceptanceStatus === client_1.CustomerAcceptanceStatus.PROBLEM_REPORTED) {
            throw new common_1.BadRequestException('Cannot accept a delivery with an open reported problem.');
        }
        const acceptedQty = Number(body.acceptedQtyKg ?? del.deliveredQtyKg ?? del.declaredWeightKg ?? 0);
        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.deliveryRecord.update({
                where: { id: del.id },
                data: {
                    customerAcceptanceStatus: client_1.CustomerAcceptanceStatus.ACCEPTED,
                    customerAcceptedAt: new Date(),
                    customerAcceptedById: customerUserId,
                    customerAcceptedQtyKg: acceptedQty,
                    customerAcceptanceNotes: body.notes?.trim() || null,
                },
            });
            const existingRec = await tx.customerReceivable.findUnique({
                where: { orderId: order.id },
                select: { status: true },
            });
            const alreadyPaidInFull = existingRec?.status === client_1.PaymentStatus.PAID;
            await tx.order.update({
                where: { id: order.id },
                data: { status: alreadyPaidInFull ? client_1.OrderStatus.PAID : client_1.OrderStatus.FULFILLED },
            });
            if (order.fulfillment) {
                await tx.orderFulfillment.update({
                    where: { id: order.fulfillment.id },
                    data: {
                        status: alreadyPaidInFull
                            ? client_1.FulfillmentStatus.COMPLETED
                            : client_1.FulfillmentStatus.CUSTOMER_ACCEPTED,
                    },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId: customerUserId,
                    action: 'APPROVE',
                    entityType: 'CustomerDeliveryAcceptance',
                    entityId: del.id,
                    entityNo: order.orderNo,
                    newValues: { customerAcceptanceStatus: 'ACCEPTED', acceptedQtyKg: acceptedQty },
                },
            });
            await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.ORDER, `Customer Accepted Delivery — ${order.orderNo}`, `${order.customers.name} confirmed acceptance of ${order.orderNo} (${acceptedQty} kg). Ready for payment receipt submission.`, 'Order', order.id);
            return updated;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async customerReportProblem(orderId, customerUserId, body, photoUrl) {
        const { order } = await this.verifyCustomerOrderOwnership(customerUserId, orderId);
        const del = order.delivery_records;
        if (!del || del.status !== 'DELIVERED') {
            throw new common_1.BadRequestException('Delivery problem can only be reported after POD submission.');
        }
        if (del.customerAcceptanceStatus === client_1.CustomerAcceptanceStatus.ACCEPTED) {
            throw new common_1.BadRequestException('Accepted delivery cannot be marked as problematic.');
        }
        if (!body.details || body.details.trim().length < 5) {
            throw new common_1.BadRequestException('Please describe the delivery problem (at least 5 characters).');
        }
        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.deliveryRecord.update({
                where: { id: del.id },
                data: {
                    customerAcceptanceStatus: client_1.CustomerAcceptanceStatus.PROBLEM_REPORTED,
                    customerProblemCategory: body.category || 'OTHER',
                    customerProblemDetails: body.details.trim(),
                    customerProblemPhotoUrl: photoUrl || null,
                },
            });
            if (order.fulfillment) {
                await tx.orderFulfillment.update({
                    where: { id: order.fulfillment.id },
                    data: { status: client_1.FulfillmentStatus.CUSTOMER_DISPUTED },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId: customerUserId,
                    action: 'UPDATE',
                    entityType: 'CustomerDeliveryProblem',
                    entityId: del.id,
                    entityNo: order.orderNo,
                    newValues: { category: body.category, details: body.details.trim() },
                },
            });
            await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.DELIVERY, `Customer Reported Delivery Problem — ${order.orderNo}`, `${order.customers.name} reported (${body.category}): ${body.details.trim()}`, 'Order', order.id);
            return updated;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async customerSubmitPaymentReceipt(orderId, customerUserId, body, receiptUrl, receiptName) {
        const { order } = await this.verifyCustomerOrderOwnership(customerUserId, orderId);
        if (order.delivery_records?.customerAcceptanceStatus !== client_1.CustomerAcceptanceStatus.ACCEPTED) {
            throw new common_1.BadRequestException('You must accept delivery before submitting a payment receipt.');
        }
        if (!receiptUrl) {
            throw new common_1.BadRequestException('A payment receipt image or document is required.');
        }
        const amount = Number(body.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new common_1.BadRequestException('Payment amount must be greater than zero.');
        }
        const outstanding = order.customer_receivables
            ? Number(order.customer_receivables.balance)
            : Number(order.totalAmount);
        if (amount > outstanding + 0.01) {
            throw new common_1.BadRequestException(`Submitted amount (ETB ${amount.toLocaleString()}) exceeds outstanding balance (ETB ${outstanding.toLocaleString()}).`);
        }
        return this.prisma.$transaction(async (tx) => {
            const count = await tx.customerPaymentSubmission.count();
            let seq = count + 1;
            const yr = new Date().getFullYear();
            let submissionNo = `CPS-${yr}-${String(seq).padStart(4, '0')}`;
            while (await tx.customerPaymentSubmission.findUnique({ where: { submissionNo } })) {
                seq++;
                submissionNo = `CPS-${yr}-${String(seq).padStart(4, '0')}`;
            }
            const submission = await tx.customerPaymentSubmission.create({
                data: {
                    submissionNo,
                    customerId: order.customerId,
                    orderId: order.id,
                    receivableId: order.customer_receivables?.id || null,
                    submittedAmount: amount,
                    paymentMethod: body.paymentMethod || 'BANK_TRANSFER',
                    paymentDate: body.paymentDate ? new Date(body.paymentDate) : new Date(),
                    bankReference: body.bankReference?.trim() || null,
                    notes: body.notes?.trim() || null,
                    receiptUrl,
                    receiptName: receiptName || null,
                    status: client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: customerUserId,
                    action: 'CREATE',
                    entityType: 'CustomerPaymentSubmission',
                    entityId: submission.id,
                    entityNo: submissionNo,
                    newValues: { submittedAmount: amount, status: 'PENDING_MANAGER_REVIEW' },
                },
            });
            await this.notifyRolesTx(tx, [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER], client_1.NotificationType.PAYMENT, `Payment Receipt Submitted — ${order.orderNo}`, `${order.customers.name} submitted payment evidence ${submissionNo} for ETB ${amount.toLocaleString()}. Review & approve for Finance.`, 'CustomerPaymentSubmission', submission.id);
            return submission;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async listPaymentSubmissions(status) {
        return this.prisma.customerPaymentSubmission.findMany({
            where: status ? { status } : {},
            orderBy: { createdAt: 'desc' },
            include: {
                customer: { select: { id: true, name: true, customerId: true, phone: true } },
                order: { select: { id: true, orderNo: true, totalAmount: true, status: true } },
                receivable: { select: { id: true, invoiceNo: true, totalAmount: true, paidAmount: true, balance: true, status: true } },
                reviewed_by: { select: { id: true, name: true } },
                posted_by: { select: { id: true, name: true } },
                bank_account: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
                payment_transaction: { select: { id: true, paymentNo: true, amount: true, paymentDate: true } },
            },
        });
    }
    async managerReviewPaymentSubmission(submissionId, managerId, body) {
        if ((body.decision === 'REJECT' || body.decision === 'RETURN') && (!body.reason || body.reason.trim().length < 3)) {
            throw new common_1.BadRequestException('A clear reason is required when rejecting or returning a payment submission.');
        }
        return this.prisma.$transaction(async (tx) => {
            if (body.decision === 'APPROVE') {
                let targetBankId = body.bankAccountId;
                if (!targetBankId) {
                    const defaultBank = await tx.bankAccount.findFirst({
                        where: { isActive: true },
                        orderBy: { createdAt: 'asc' },
                    });
                    if (!defaultBank) {
                        throw new common_1.BadRequestException('No active company bank/cash account available to post this payment.');
                    }
                    targetBankId = defaultBank.id;
                }
                const claim = await tx.customerPaymentSubmission.updateMany({
                    where: { id: submissionId, status: client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW },
                    data: {
                        status: client_1.PaymentSubmissionStatus.POSTED,
                        reviewedById: managerId,
                        reviewedAt: new Date(),
                        reviewNotes: body.notes?.trim() || null,
                        postedById: managerId,
                        postedAt: new Date(),
                        bankAccountId: targetBankId,
                    },
                });
                if (claim.count === 0) {
                    throw new common_1.ConflictException('Payment submission was already reviewed or posted.');
                }
                const posted = await this.executeAtomicPaymentPosting(tx, submissionId, targetBankId, managerId, body.notes);
                await tx.notification.updateMany({
                    where: { entityType: 'CustomerPaymentSubmission', entityId: submissionId, isRead: false },
                    data: { isRead: true, readAt: new Date() },
                });
                return posted;
            }
            const sub = await tx.customerPaymentSubmission.findUnique({
                where: { id: submissionId },
                include: {
                    customer: { include: { portal_users: { select: { id: true } } } },
                    order: true,
                },
            });
            if (!sub)
                throw new common_1.NotFoundException('Payment submission not found.');
            if (sub.status !== client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW) {
                throw new common_1.BadRequestException(`Only PENDING_MANAGER_REVIEW submissions can be reviewed (current: ${sub.status}).`);
            }
            const targetStatus = body.decision === 'RETURN'
                ? client_1.PaymentSubmissionStatus.RETURNED_FOR_CORRECTION
                : client_1.PaymentSubmissionStatus.REJECTED;
            const updated = await tx.customerPaymentSubmission.update({
                where: { id: sub.id },
                data: {
                    status: targetStatus,
                    reviewedById: managerId,
                    reviewedAt: new Date(),
                    rejectionReason: body.reason.trim(),
                    reviewNotes: body.notes?.trim() || null,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerId,
                    action: 'REJECT',
                    entityType: 'CustomerPaymentSubmission',
                    entityId: sub.id,
                    entityNo: sub.submissionNo,
                    newValues: { status: targetStatus, reason: body.reason.trim() },
                },
            });
            await tx.notification.updateMany({
                where: { entityType: 'CustomerPaymentSubmission', entityId: sub.id, isRead: false },
                data: { isRead: true, readAt: new Date() },
            });
            await this.notifyCustomerTx(tx, {
                customerId: sub.customerId,
                type: client_1.NotificationType.PAYMENT,
                priority: 'HIGH',
                actionRequired: true,
                category: 'PAYMENT',
                dedupeKey: `cust-payment-${targetStatus.toLowerCase()}-${sub.id}`,
                title: `Payment Submission ${targetStatus === 'REJECTED' ? 'Rejected' : 'Returned'} — ${sub.order.orderNo}`,
                message: `${sub.submissionNo}: ${body.reason.trim()}`,
                entityType: 'Order',
                entityId: sub.orderId,
            });
            return updated;
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async financePostPayment(submissionId, financeUserId, body) {
        if (!body.bankAccountId) {
            throw new common_1.BadRequestException('Please select the receiving company bank/cash account.');
        }
        return this.prisma.$transaction(async (tx) => {
            const claim = await tx.customerPaymentSubmission.updateMany({
                where: { id: submissionId, status: client_1.PaymentSubmissionStatus.APPROVED_FOR_FINANCE },
                data: {
                    status: client_1.PaymentSubmissionStatus.POSTED,
                    postedById: financeUserId,
                    postedAt: new Date(),
                    bankAccountId: body.bankAccountId,
                },
            });
            if (claim.count === 0) {
                throw new common_1.BadRequestException('Payment submission is not in APPROVED_FOR_FINANCE status or has already been posted.');
            }
            return this.executeAtomicPaymentPosting(tx, submissionId, body.bankAccountId, financeUserId, body.notes);
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async executeAtomicPaymentPosting(tx, submissionId, bankAccountId, actorId, notes) {
        const sub = await tx.customerPaymentSubmission.findUnique({
            where: { id: submissionId },
            include: {
                customer: { include: { portal_users: { select: { id: true } } } },
                order: { include: { fulfillment: true } },
                receivable: true,
            },
        });
        if (!sub)
            throw new common_1.NotFoundException('Payment submission not found.');
        const bankAccount = await tx.bankAccount.findUnique({ where: { id: bankAccountId } });
        if (!bankAccount || !bankAccount.isActive) {
            throw new common_1.BadRequestException('Selected company bank account is invalid or inactive.');
        }
        let receivable = sub.receivable;
        if (!receivable) {
            receivable = await tx.customerReceivable.findUnique({ where: { orderId: sub.orderId } });
        }
        if (!receivable) {
            const termsDays = sub.customer?.paymentTermsDays || 30;
            const count = await tx.customerReceivable.count();
            let seq = count + 1;
            const yr = new Date().getFullYear();
            let invoiceNo = `INV-${yr}-${String(seq).padStart(4, '0')}`;
            while (await tx.customerReceivable.findUnique({ where: { invoiceNo } })) {
                seq++;
                invoiceNo = `INV-${yr}-${String(seq).padStart(4, '0')}`;
            }
            receivable = await tx.customerReceivable.create({
                data: {
                    invoiceNo,
                    orderId: sub.orderId,
                    customerId: sub.customerId,
                    totalAmount: sub.order.totalAmount,
                    paidAmount: 0,
                    balance: sub.order.totalAmount,
                    status: client_1.PaymentStatus.UNPAID,
                    dueDate: new Date(Date.now() + termsDays * 86400000),
                },
            });
        }
        const amount = Number(sub.submittedAmount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new common_1.BadRequestException('Submitted payment amount must be greater than zero.');
        }
        if (amount > receivable.balance + 0.01) {
            throw new common_1.BadRequestException(`Payment amount (ETB ${amount.toLocaleString()}) exceeds receivable balance (ETB ${receivable.balance.toLocaleString()}).`);
        }
        const bankBalanceBefore = Number(bankAccount.balance);
        const newBankBalance = Number((bankBalanceBefore + amount).toFixed(2));
        const yr = new Date().getFullYear();
        const btxCount = await tx.bankTransaction.count();
        let btxSeq = btxCount + 1;
        let transactionNo = `BTX-${yr}-${String(btxSeq).padStart(4, '0')}`;
        while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
            btxSeq++;
            transactionNo = `BTX-${yr}-${String(btxSeq).padStart(4, '0')}`;
        }
        const bankTx = await tx.bankTransaction.create({
            data: {
                transactionNo,
                bankAccountId: bankAccount.id,
                type: 'DEPOSIT',
                amount,
                balanceAfter: newBankBalance,
                description: `Customer payment posted (${sub.submissionNo}): ${sub.customer.name} (${receivable.invoiceNo})`,
                reference: sub.bankReference || receivable.invoiceNo,
                transactionDate: sub.paymentDate,
                recordedById: actorId,
            },
        });
        await tx.bankAccount.update({
            where: { id: bankAccount.id },
            data: { balance: newBankBalance },
        });
        const receivableBalanceBefore = Number(receivable.balance);
        const newPaid = Number((receivable.paidAmount + amount).toFixed(2));
        const newRecBalance = Math.max(0, Number((receivable.totalAmount - newPaid).toFixed(2)));
        const newRecStatus = newRecBalance <= 0.01 ? client_1.PaymentStatus.PAID : client_1.PaymentStatus.PARTIAL;
        await tx.customerReceivable.update({
            where: { id: receivable.id },
            data: {
                paidAmount: newPaid,
                balance: newRecBalance,
                status: newRecStatus,
            },
        });
        const payCount = await tx.paymentTransaction.count();
        let paySeq = payCount + 1;
        let paymentNo = `PAY-${yr}-${String(paySeq).padStart(4, '0')}`;
        while (await tx.paymentTransaction.findUnique({ where: { paymentNo } })) {
            paySeq++;
            paymentNo = `PAY-${yr}-${String(paySeq).padStart(4, '0')}`;
        }
        const paymentTxn = await tx.paymentTransaction.create({
            data: {
                paymentNo,
                customerId: sub.customerId,
                receivableId: receivable.id,
                amount,
                paymentDate: sub.paymentDate,
                method: sub.paymentMethod,
                reference: sub.bankReference || sub.submissionNo,
                bankAccountId: bankAccount.id,
                recordedById: actorId,
                notes: `Verified & posted from ${sub.submissionNo} via ${bankTx.transactionNo}${notes ? ` — ${notes}` : ''}`,
            },
        });
        const updatedSubmission = await tx.customerPaymentSubmission.update({
            where: { id: sub.id },
            data: { receivableId: receivable.id, paymentTransactionId: paymentTxn.id },
        });
        if (this.salesCommissionsService) {
            await this.salesCommissionsService.accrueCommissionForPaymentTx(tx, paymentTxn);
        }
        if (newRecStatus === client_1.PaymentStatus.PAID) {
            await tx.order.update({
                where: { id: sub.orderId },
                data: { status: client_1.OrderStatus.PAID },
            });
            if (sub.order.fulfillment) {
                await tx.orderFulfillment.update({
                    where: { id: sub.order.fulfillment.id },
                    data: { status: client_1.FulfillmentStatus.COMPLETED },
                });
            }
            const otherOpen = await tx.customerPaymentSubmission.findMany({
                where: {
                    orderId: sub.orderId,
                    id: { not: sub.id },
                    paymentTransactionId: null,
                    status: {
                        in: [
                            client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW,
                            client_1.PaymentSubmissionStatus.APPROVED_FOR_FINANCE,
                            client_1.PaymentSubmissionStatus.RETURNED_FOR_CORRECTION,
                        ],
                    },
                },
                select: { id: true, submissionNo: true, status: true },
            });
            if (otherOpen.length > 0) {
                await tx.customerPaymentSubmission.updateMany({
                    where: { id: { in: otherOpen.map((o) => o.id) } },
                    data: {
                        status: client_1.PaymentSubmissionStatus.REJECTED,
                        rejectionReason: `Superseded: Invoice ${receivable.invoiceNo} settled in full via ${paymentNo}`,
                    },
                });
            }
        }
        await tx.auditLog.create({
            data: {
                userId: actorId,
                action: 'CREATE',
                entityType: 'FinancePaymentPosting',
                entityId: paymentTxn.id,
                entityNo: paymentNo,
                oldValues: {
                    bankBalanceBefore,
                    receivableBalanceBefore,
                },
                newValues: {
                    submissionNo: sub.submissionNo,
                    amount,
                    bankAccountId: bankAccount.id,
                    newBankBalance,
                    receivableBalanceAfter: newRecBalance,
                    receivableStatus: newRecStatus,
                },
            },
        });
        await this.notifyCustomerTx(tx, {
            customerId: sub.customerId,
            type: client_1.NotificationType.PAYMENT,
            priority: 'MEDIUM',
            actionRequired: false,
            category: 'PAYMENT',
            dedupeKey: `cust-payment-posted-${paymentTxn.id}`,
            title: `Payment Verified & Recorded — ${sub.order.orderNo}`,
            message: `Your payment of ETB ${amount.toLocaleString()} (${paymentNo}) has been verified and posted. Remaining balance: ETB ${newRecBalance.toLocaleString()}.`,
            entityType: 'Order',
            entityId: sub.orderId,
        });
        return {
            submission: updatedSubmission,
            paymentTransaction: paymentTxn,
            bankTransaction: bankTx,
            bankBalanceAfter: newBankBalance,
            receivableBalanceAfter: newRecBalance,
            receivableStatus: newRecStatus,
        };
    }
    async reconcileStalePaymentSubmission(submissionId, actorId) {
        return this.prisma.$transaction(async (tx) => {
            const sub = await tx.customerPaymentSubmission.findUnique({
                where: { id: submissionId },
                include: { receivable: true, order: true },
            });
            if (!sub)
                throw new common_1.NotFoundException('Payment submission not found.');
            if (sub.paymentTransactionId) {
                throw new common_1.BadRequestException('This submission is already linked to a posted payment transaction.');
            }
            if (sub.status !== client_1.PaymentSubmissionStatus.APPROVED_FOR_FINANCE &&
                sub.status !== client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW &&
                sub.status !== client_1.PaymentSubmissionStatus.RETURNED_FOR_CORRECTION) {
                throw new common_1.BadRequestException(`Submission is already in terminal status ${sub.status}.`);
            }
            const receivable = sub.receivable || (await tx.customerReceivable.findUnique({ where: { orderId: sub.orderId } }));
            if (!receivable || receivable.balance > 0.01 || receivable.status !== client_1.PaymentStatus.PAID) {
                throw new common_1.BadRequestException('Reconciliation is only valid when the associated invoice is already fully settled (balance = 0, status = PAID).');
            }
            const existingPayTx = await tx.paymentTransaction.findFirst({
                where: { receivableId: receivable.id },
                orderBy: { createdAt: 'desc' },
                select: { paymentNo: true },
            });
            const reason = `Closed by reconciliation: Invoice ${receivable.invoiceNo} was already settled in full${existingPayTx ? ` via ${existingPayTx.paymentNo}` : ''}. No duplicate payment posted.`;
            const updated = await tx.customerPaymentSubmission.update({
                where: { id: sub.id },
                data: {
                    status: client_1.PaymentSubmissionStatus.REJECTED,
                    reviewedById: sub.reviewedById || actorId,
                    reviewedAt: sub.reviewedAt || new Date(),
                    rejectionReason: reason,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: actorId,
                    action: 'UPDATE',
                    entityType: 'CustomerPaymentSubmissionReconciliation',
                    entityId: sub.id,
                    entityNo: sub.submissionNo,
                    oldValues: { status: sub.status, paymentTransactionId: null },
                    newValues: { status: client_1.PaymentSubmissionStatus.REJECTED, reason },
                },
            });
            await tx.notification.updateMany({
                where: { entityType: 'CustomerPaymentSubmission', entityId: sub.id, isRead: false },
                data: { isRead: true, readAt: new Date() },
            });
            return updated;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async notifyCustomerTx(tx, params) {
        if (!params.customerId ||
            typeof tx.user?.findMany !== 'function' ||
            typeof tx.notification?.create !== 'function') {
            return;
        }
        const users = await tx.user.findMany({
            where: {
                portal_customer_id: params.customerId,
                role: client_1.UserRole.CUSTOMER,
                status: 'ACTIVE',
            },
            select: {
                id: true,
                portal_customer: { select: { isActive: true, portalIsActive: true } },
            },
        });
        const eligibleUsers = (users || []).filter((u) => !u.portal_customer ||
            (u.portal_customer.isActive !== false && u.portal_customer.portalIsActive !== false));
        const entityType = params.entityType || 'Order';
        for (const u of eligibleUsers) {
            const existing = typeof tx.notification.findFirst === 'function'
                ? await tx.notification.findFirst({
                    where: { userId: u.id, dedupeKey: params.dedupeKey },
                    select: { id: true },
                })
                : null;
            if (!existing) {
                try {
                    await tx.notification.create({
                        data: {
                            userId: u.id,
                            type: params.type,
                            priority: params.priority || 'MEDIUM',
                            actionRequired: params.actionRequired ?? false,
                            category: params.category || 'ORDERS',
                            dedupeKey: params.dedupeKey,
                            title: params.title,
                            message: params.message,
                            entityType,
                            entityId: params.entityId,
                        },
                    });
                }
                catch (err) {
                    if (err?.code !== 'P2002')
                        throw err;
                }
            }
        }
    }
    async notifyRolesTx(tx, roles, type, title, message, entityType, entityId) {
        const users = await tx.user.findMany({
            where: { role: { in: roles }, status: 'ACTIVE' },
            select: { id: true },
        });
        if (users.length === 0) {
            console.warn(`[FulfillmentService] No active users for roles ${roles.join(', ')} (${entityType}:${entityId})`);
            return;
        }
        for (const u of users) {
            const existingUnread = await tx.notification.findFirst({
                where: { userId: u.id, entityType, entityId, title, isRead: false },
                select: { id: true },
            });
            if (!existingUnread) {
                await tx.notification.create({
                    data: {
                        userId: u.id,
                        type,
                        title,
                        message,
                        entityType,
                        entityId,
                    },
                });
            }
        }
    }
};
exports.FulfillmentService = FulfillmentService;
exports.FulfillmentService = FulfillmentService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        sales_commissions_service_1.SalesCommissionsService])
], FulfillmentService);
//# sourceMappingURL=fulfillment.service.js.map