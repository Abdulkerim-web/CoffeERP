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
exports.DeliveryService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_thresholds_config_1 = require("../notifications/notification-thresholds.config");
let DeliveryService = class DeliveryService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async findAll(query, user) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = user?.role === client_1.UserRole.DELIVERY_DRIVER ? { driverId: user.id } : {};
        const [data, total] = await Promise.all([
            this.prisma.deliveryRecord.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    orders: {
                        select: {
                            orderNo: true,
                            status: true,
                            totalAmount: true,
                            fulfillmentType: true,
                            customers: { select: { name: true, phone: true } },
                            order_line_items: {
                                select: {
                                    quantity: true,
                                    weightKg: true,
                                    roastLevel: true,
                                    productForm: true,
                                    coffee_origins: { select: { name: true } },
                                },
                            },
                        },
                    },
                    users_delivery_records_driverIdTousers: { select: { id: true, name: true, phone: true } },
                },
            }),
            this.prisma.deliveryRecord.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findOne(id, user) {
        const d = await this.prisma.deliveryRecord.findUnique({
            where: { id },
            include: {
                orders: {
                    include: {
                        customers: true,
                        order_line_items: { include: { coffee_origins: true, package_sizes: true } },
                    },
                },
                users_delivery_records_driverIdTousers: { select: { id: true, name: true, phone: true } },
            },
        });
        if (!d)
            throw new common_1.NotFoundException('Delivery not found');
        if (user?.role === client_1.UserRole.DELIVERY_DRIVER && d.driverId !== user.id) {
            throw new common_1.ForbiddenException('You can only view deliveries assigned to you.');
        }
        return d;
    }
    async listDrivers() {
        return this.prisma.user.findMany({
            where: { role: client_1.UserRole.DELIVERY_DRIVER, status: 'ACTIVE' },
            select: { id: true, name: true, email: true, phone: true },
            orderBy: { name: 'asc' },
        });
    }
    async create(data, _createdById) {
        if (!data?.orderId) {
            throw new common_1.BadRequestException('Order ID is required to create a delivery.');
        }
        const order = await this.prisma.order.findUnique({
            where: { id: data.orderId },
            include: { customers: true },
        });
        if (!order)
            throw new common_1.NotFoundException('Order not found.');
        if (!['PACKED', 'CONFIRMED', 'PARTIALLY_FULFILLED'].includes(order.status)) {
            throw new common_1.BadRequestException(`Order ${order.orderNo} is in status ${order.status}. Only PACKED, CONFIRMED, or PARTIALLY_FULFILLED orders can be prepared for delivery.`);
        }
        const existing = await this.prisma.deliveryRecord.findUnique({
            where: { orderId: data.orderId },
        });
        if (existing) {
            throw new common_1.ConflictException(`Delivery ${existing.deliveryNo} already exists for order ${order.orderNo}.`);
        }
        if (data.driverId) {
            const driver = await this.prisma.user.findFirst({
                where: { id: data.driverId, role: client_1.UserRole.DELIVERY_DRIVER, status: 'ACTIVE' },
            });
            if (!driver)
                throw new common_1.BadRequestException('Selected driver is invalid or inactive.');
        }
        let parsedScheduledDate = null;
        if (data.scheduledDate && String(data.scheduledDate).trim()) {
            const d = new Date(data.scheduledDate);
            if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 2000 || d.getUTCFullYear() > 2100) {
                throw new common_1.BadRequestException('Invalid scheduled delivery date. Year must be between 2000 and 2100.');
            }
            parsedScheduledDate = d;
        }
        const fulfillment = await this.prisma.orderFulfillment.findUnique({ where: { orderId: data.orderId } });
        if (fulfillment && fulfillment.status !== 'PREPARATION_APPROVED') {
            throw new common_1.BadRequestException(`Order ${order.orderNo} fulfillment is ${fulfillment.status}. Complete and approve Storekeeper preparation before assigning delivery.`);
        }
        const count = await this.prisma.deliveryRecord.count();
        let seq = count + 1;
        let deliveryNo = `DEL-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
        while (await this.prisma.deliveryRecord.findUnique({ where: { deliveryNo } })) {
            seq++;
            deliveryNo = `DEL-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
        }
        return this.prisma.$transaction(async (tx) => {
            const created = await tx.deliveryRecord.create({
                data: {
                    deliveryNo,
                    orderId: data.orderId,
                    fulfillmentId: fulfillment?.id || null,
                    driverId: data.driverId || null,
                    vehicleNo: data.vehicleNo?.trim() || null,
                    scheduledDate: parsedScheduledDate,
                    deliveryAddress: data.deliveryAddress?.trim() || order.deliveryAddress || order.customers?.address || null,
                    recipientName: data.recipientName?.trim() || order.customers?.contactPerson || null,
                    declaredWeightKg: fulfillment ? Number(fulfillment.netWeightKg ?? fulfillment.preparedQtyKg ?? fulfillment.orderedQtyKg) : null,
                    notes: data.notes?.trim() || null,
                    status: 'ASSIGNED',
                },
                include: {
                    orders: { select: { orderNo: true, customers: { select: { name: true } } } },
                    users_delivery_records_driverIdTousers: { select: { id: true, name: true } },
                },
            });
            if (fulfillment && data.driverId) {
                await tx.orderFulfillment.update({
                    where: { id: fulfillment.id },
                    data: { status: 'DRIVER_ASSIGNED' },
                });
            }
            if (data.driverId) {
                await tx.notification.create({
                    data: {
                        userId: data.driverId,
                        type: 'DELIVERY',
                        priority: 'HIGH',
                        actionRequired: true,
                        category: 'DELIVERY',
                        dedupeKey: `delivery-assigned-${created.id}-${data.driverId}`,
                        title: `New Delivery Assigned — ${order.orderNo}`,
                        message: `You are assigned delivery ${deliveryNo} for ${order.customers?.name || 'Customer'} → ${created.deliveryAddress || 'Customer Address'}.`,
                        entityType: 'DeliveryRecord',
                        entityId: created.id,
                    },
                });
                await this.notificationsService?.notifyCustomerByCustomerId?.({
                    customerId: order.customerId,
                    type: 'DELIVERY',
                    priority: 'MEDIUM',
                    actionRequired: false,
                    category: 'DELIVERY',
                    dedupeKey: `cust-delivery-assigned-${order.id}`,
                    title: `Delivery Scheduled — ${order.orderNo}`,
                    message: `Delivery ${deliveryNo} for your order ${order.orderNo} has been assigned${parsedScheduledDate ? ` for ${parsedScheduledDate.toLocaleDateString()}` : ''}.`,
                    entityType: 'Order',
                    entityId: order.id,
                    tx,
                });
            }
            return created;
        }, { maxWait: 10000, timeout: 30000 });
    }
    async dispatch(id, user) {
        const d = await this.prisma.deliveryRecord.findUnique({ where: { id } });
        if (!d)
            throw new common_1.NotFoundException('Delivery not found');
        if (!d.driverId) {
            throw new common_1.BadRequestException('Cannot dispatch an unassigned delivery. Assign a driver first.');
        }
        if (user?.role === client_1.UserRole.DELIVERY_DRIVER && d.driverId !== user.id) {
            throw new common_1.ForbiddenException('You can only dispatch deliveries assigned to you.');
        }
        if (d.status !== 'ASSIGNED') {
            throw new common_1.BadRequestException(`Cannot dispatch delivery in status ${d.status}.`);
        }
        const result = await this.prisma.$transaction(async (tx) => {
            const updated = await tx.deliveryRecord.update({
                where: { id },
                data: { status: 'OUT_FOR_DELIVERY', pickedUpAt: new Date() },
                include: { orders: { include: { customers: true } } },
            });
            await tx.order.update({
                where: { id: d.orderId },
                data: { status: 'OUT_FOR_DELIVERY' },
            });
            if (updated.orders?.customerId) {
                await this.notificationsService?.notifyCustomerByCustomerId?.({
                    customerId: updated.orders.customerId,
                    type: 'DELIVERY',
                    priority: 'HIGH',
                    actionRequired: false,
                    category: 'DELIVERY',
                    dedupeKey: `cust-order-out-for-delivery-${d.orderId}`,
                    title: `Order Out for Delivery — ${updated.orders.orderNo}`,
                    message: `Your order ${updated.orders.orderNo} (Delivery ${updated.deliveryNo}) is now out for delivery to ${updated.deliveryAddress || updated.orders.deliveryAddress || 'your delivery address'}.`,
                    entityType: 'Order',
                    entityId: d.orderId,
                    tx,
                });
            }
            return updated;
        }, { maxWait: 10000, timeout: 30000 });
        if (Number(result.orders?.totalAmount || 0) >= notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.HIGH_VALUE_ORDER_ETB) {
            await this.notificationsService?.notifyManagersEvent({
                type: 'DELIVERY',
                priority: 'LOW',
                actionRequired: false,
                category: 'DELIVERY',
                dedupeKey: `delivery-dispatched-${result.id}`,
                title: `High-Value Delivery Dispatched — ${result.orders?.orderNo || result.deliveryNo}`,
                message: `Delivery ${result.deliveryNo} for ${result.orders?.customers?.name || 'Customer'} (ETB ${Number(result.orders?.totalAmount || 0).toLocaleString()}) is out for delivery.`,
                entityType: 'DeliveryRecord',
                entityId: result.id,
            });
        }
        return result;
    }
    async complete(id, body, user) {
        const payload = typeof body === 'string' ? { notes: body } : (body ?? {});
        const d = await this.prisma.deliveryRecord.findUnique({ where: { id } });
        if (!d)
            throw new common_1.NotFoundException('Delivery not found');
        if (user?.role === client_1.UserRole.DELIVERY_DRIVER && d.driverId !== user.id) {
            throw new common_1.ForbiddenException('You can only complete deliveries assigned to you.');
        }
        if (d.status === 'DELIVERED') {
            throw new common_1.BadRequestException('Delivery is already completed.');
        }
        if (d.status !== 'OUT_FOR_DELIVERY') {
            throw new common_1.BadRequestException(`Delivery must be dispatched (OUT_FOR_DELIVERY) before confirming delivery. Current status: ${d.status}.`);
        }
        const recipientName = (payload.recipientName || d.recipientName || '').trim();
        if (!recipientName) {
            throw new common_1.BadRequestException('Recipient name is required for Proof of Delivery.');
        }
        return this.prisma.$transaction(async (tx) => {
            await this.consumeReservedInventory(d.orderId, tx);
            const delivery = await tx.deliveryRecord.update({
                where: { id },
                data: {
                    status: 'DELIVERED',
                    deliveredAt: new Date(),
                    recipientName,
                    podPhotoUrl: payload.podPhotoUrl || d.podPhotoUrl || null,
                    verifiedById: user?.id || null,
                    verifiedAt: new Date(),
                    ...(payload.notes ? { notes: d.notes ? `${d.notes}\nPOD: ${payload.notes}` : `POD: ${payload.notes}` } : {}),
                },
            });
            await tx.order.update({
                where: { id: d.orderId },
                data: { status: 'DELIVERED' },
            });
            let createdInvoiceNo = null;
            const order = await tx.order.findUnique({
                where: { id: d.orderId },
                include: { customers: true },
            });
            if (order) {
                const existingRec = await tx.customerReceivable.findUnique({
                    where: { orderId: order.id },
                });
                createdInvoiceNo = existingRec?.invoiceNo || null;
                if (!existingRec) {
                    const count = await tx.customerReceivable.count();
                    let seq = count + 1;
                    let invoiceNo = `INV-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
                    while (await tx.customerReceivable.findUnique({ where: { invoiceNo } })) {
                        seq++;
                        invoiceNo = `INV-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
                    }
                    createdInvoiceNo = invoiceNo;
                    const termsDays = order.customers?.paymentTermsDays || 30;
                    const dueDate = new Date(Date.now() + termsDays * 86400000);
                    await tx.customerReceivable.create({
                        data: {
                            invoiceNo,
                            orderId: order.id,
                            customerId: order.customerId,
                            totalAmount: order.totalAmount,
                            paidAmount: 0,
                            balance: order.totalAmount,
                            status: 'UNPAID',
                            dueDate,
                        },
                    });
                }
            }
            await this.notificationsService?.resolveActionableNotifications('DeliveryRecord', d.id, tx);
            if (order) {
                await this.notificationsService?.notifyCustomerByCustomerId?.({
                    customerId: order.customerId,
                    type: 'DELIVERY',
                    priority: 'HIGH',
                    actionRequired: true,
                    category: 'DELIVERY',
                    dedupeKey: `cust-order-delivered-${order.id}`,
                    title: `Order Delivered — ${order.orderNo} (POD Confirmed)`,
                    message: `Your order ${order.orderNo} was delivered on ${(delivery.deliveredAt ? new Date(delivery.deliveredAt) : new Date()).toLocaleString()} (Delivery ${delivery.deliveryNo}, received by ${recipientName}). Please review Proof of Delivery in your portal.`,
                    entityType: 'Order',
                    entityId: order.id,
                    tx,
                });
            }
            return { delivery, order, createdInvoiceNo };
        }, { maxWait: 15000, timeout: 30000 }).then(async ({ delivery, order, createdInvoiceNo }) => {
            if (order) {
                await this.notificationsService?.notifyManagersEvent({
                    type: 'DELIVERY',
                    priority: 'LOW',
                    actionRequired: false,
                    category: 'DELIVERY',
                    dedupeKey: `delivery-completed-${delivery.id}`,
                    title: `Delivery Completed (POD Recorded) — ${order.orderNo}`,
                    message: `Delivery ${delivery.deliveryNo} to ${order.customers?.name || 'Customer'} was delivered and received by ${recipientName}. Invoice ${createdInvoiceNo || 'generated'} remains UNPAID until customer payment is posted.`,
                    entityType: 'DeliveryRecord',
                    entityId: delivery.id,
                });
            }
            return delivery;
        });
    }
    async fail(id, body, user) {
        const d = await this.prisma.deliveryRecord.findUnique({ where: { id } });
        if (!d)
            throw new common_1.NotFoundException('Delivery not found');
        if (user?.role === client_1.UserRole.DELIVERY_DRIVER && d.driverId !== user.id) {
            throw new common_1.ForbiddenException('You can only update deliveries assigned to you.');
        }
        if (d.status === 'DELIVERED') {
            throw new common_1.BadRequestException('Cannot mark a delivered order as failed.');
        }
        if (!body?.failureReason?.trim()) {
            throw new common_1.BadRequestException('Failure reason is required.');
        }
        const updated = await this.prisma.deliveryRecord.update({
            where: { id },
            data: {
                status: 'FAILED',
                failedAt: new Date(),
                failureReason: body.failureReason.trim(),
                ...(body.notes ? { notes: d.notes ? `${d.notes}\nFailed: ${body.notes}` : body.notes } : {}),
            },
            include: { orders: { include: { customers: true } } },
        });
        await this.notificationsService?.notifyManagersEvent({
            type: 'DELIVERY',
            priority: 'CRITICAL',
            actionRequired: true,
            category: 'DELIVERY',
            dedupeKey: `delivery-failed-${updated.id}`,
            title: `Delivery Failed — ${updated.deliveryNo}`,
            message: `Delivery ${updated.deliveryNo} for Order ${updated.orders?.orderNo || updated.orderId} (${updated.orders?.customers?.name || 'Customer'}) failed: ${body.failureReason.trim()}. Immediate intervention required.`,
            entityType: 'DeliveryRecord',
            entityId: updated.id,
        });
        if (updated.orders?.customerId) {
            await this.notificationsService?.notifyCustomerByCustomerId?.({
                customerId: updated.orders.customerId,
                type: 'DELIVERY',
                priority: 'HIGH',
                actionRequired: true,
                category: 'DELIVERY',
                dedupeKey: `cust-delivery-failed-${updated.id}`,
                title: `Delivery Attempt Failed — ${updated.orders.orderNo}`,
                message: `Delivery ${updated.deliveryNo} for your order ${updated.orders.orderNo} could not be completed (${body.failureReason.trim()}). Our team will reschedule and update you shortly.`,
                entityType: 'Order',
                entityId: updated.orderId,
            });
        }
        return updated;
    }
    async consumeReservedInventory(orderId, tx) {
        const reservations = await tx.inventoryReservation.findMany({
            where: { orderId, status: 'ACTIVE' },
            include: {
                inventory_lots: true,
            },
        });
        for (const reservation of reservations) {
            const lot = await tx.inventoryLot.findUnique({
                where: { id: reservation.lotId },
            });
            if (!lot) {
                throw new Error(`Inventory lot ${reservation.lotId} not found`);
            }
            const newTotalWeight = lot.totalWeightKg - reservation.quantityKg;
            const newReservedWeight = lot.reservedWeightKg - reservation.quantityKg;
            if (newTotalWeight < 0) {
                throw new Error(`Insufficient inventory in lot ${lot.lotNo}. Required: ${reservation.quantityKg}kg, Available: ${lot.totalWeightKg}kg`);
            }
            if (newReservedWeight < 0) {
                throw new Error(`Insufficient reserved inventory in lot ${lot.lotNo}. Required: ${reservation.quantityKg}kg, Reserved: ${lot.reservedWeightKg}kg`);
            }
            await tx.inventoryLot.update({
                where: { id: reservation.lotId },
                data: {
                    totalWeightKg: newTotalWeight,
                    reservedWeightKg: newReservedWeight,
                },
            });
            await tx.inventoryLedger.create({
                data: {
                    lotId: reservation.lotId,
                    type: 'OUT',
                    quantity: reservation.quantityKg,
                    balanceAfter: newTotalWeight,
                    reference: `Order Delivery - ${orderId}`,
                    notes: `Consumed reserved inventory for order`,
                },
            });
            await tx.inventoryReservation.update({
                where: { id: reservation.id },
                data: { status: 'CONSUMED' },
            });
        }
    }
    async getStats(user) {
        const where = user?.role === client_1.UserRole.DELIVERY_DRIVER ? { driverId: user.id } : {};
        const [total, pending, outForDelivery, delivered] = await Promise.all([
            this.prisma.deliveryRecord.count({ where }),
            this.prisma.deliveryRecord.count({ where: { ...where, status: 'ASSIGNED' } }),
            this.prisma.deliveryRecord.count({ where: { ...where, status: 'OUT_FOR_DELIVERY' } }),
            this.prisma.deliveryRecord.count({ where: { ...where, status: 'DELIVERED' } }),
        ]);
        return { total, pending, outForDelivery, delivered };
    }
};
exports.DeliveryService = DeliveryService;
exports.DeliveryService = DeliveryService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], DeliveryService);
//# sourceMappingURL=delivery.service.js.map