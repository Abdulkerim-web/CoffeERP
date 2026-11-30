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
exports.OrdersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const client_1 = require("@prisma/client");
const fulfillment_service_1 = require("../fulfillment/fulfillment.service");
const notifications_service_1 = require("../notifications/notifications.service");
let OrdersService = class OrdersService {
    constructor(prisma, fulfillmentService, notificationsService) {
        this.prisma = prisma;
        this.fulfillmentService = fulfillmentService;
        this.notificationsService = notificationsService;
    }
    async create(dto, createdById) {
        const customer = await this.prisma.customer.findUnique({
            where: { id: dto.customerId },
        });
        if (!customer || !customer.isActive) {
            throw new common_1.BadRequestException('Invalid or inactive customer selected.');
        }
        if (!dto.lineItems || dto.lineItems.length === 0) {
            throw new common_1.BadRequestException('An order must contain at least one product line item.');
        }
        const lineItemsData = [];
        let subtotal = 0;
        for (const item of dto.lineItems) {
            const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: item.originId } });
            if (!origin)
                throw new common_1.BadRequestException(`Coffee origin ${item.originId} not found.`);
            const pkgSize = await this.prisma.packageSize.findUnique({ where: { id: item.packageSizeId } });
            if (!pkgSize || !pkgSize.isActive) {
                throw new common_1.BadRequestException(`Package size ${item.packageSizeId} not found or inactive.`);
            }
            if (item.packagingMaterialId) {
                const mat = await this.prisma.packingMaterial.findUnique({ where: { id: item.packagingMaterialId } });
                if (!mat)
                    throw new common_1.BadRequestException(`Packaging material ${item.packagingMaterialId} not found.`);
            }
            const qty = Number(item.quantity);
            if (!Number.isInteger(qty) || qty <= 0) {
                throw new common_1.BadRequestException('Package quantity must be a positive integer.');
            }
            const price = Number(item.unitPrice);
            if (!Number.isFinite(price) || price <= 0) {
                throw new common_1.BadRequestException('Unit price must be a positive number.');
            }
            const lineTotal = Number((qty * price).toFixed(2));
            const totalWeightKg = Number((qty * pkgSize.weightKg).toFixed(2));
            lineItemsData.push({
                originId: item.originId,
                roastLevel: item.roastLevel,
                packageSizeId: item.packageSizeId,
                productForm: item.productForm || 'WHOLE_BEAN',
                packagingMaterialId: item.packagingMaterialId || null,
                quantity: qty,
                weightKg: totalWeightKg,
                unitPrice: price,
                lineTotal,
            });
            subtotal += lineTotal;
        }
        const isUrgent = Boolean(dto.isUrgent);
        const totalRoastedKg = Number(lineItemsData.reduce((s, li) => s + Number(li.weightKg || 0), 0).toFixed(2));
        if (isUrgent && totalRoastedKg > 20) {
            throw new common_1.BadRequestException(`Urgent orders are limited to 20 kg of roasted coffee total (requested ${totalRoastedKg} kg). Submit as a standard order instead.`);
        }
        subtotal = Number(subtotal.toFixed(2));
        const taxAmount = Number((subtotal * 0.15).toFixed(2));
        const totalAmount = Number((subtotal + taxAmount).toFixed(2));
        const currentYear = new Date().getFullYear();
        const lastOrder = await this.prisma.order.findFirst({
            where: { orderNo: { startsWith: `ORD-${currentYear}-` } },
            orderBy: { createdAt: 'desc' },
            select: { orderNo: true },
        });
        let nextNum = 1;
        if (lastOrder?.orderNo) {
            const parts = lastOrder.orderNo.split('-');
            const lastSeq = parseInt(parts[parts.length - 1], 10);
            if (!isNaN(lastSeq))
                nextNum = lastSeq + 1;
        }
        let orderNo = `ORD-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        while (await this.prisma.order.findUnique({ where: { orderNo } })) {
            nextNum++;
            orderNo = `ORD-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        }
        const initialStatus = dto.submitForApproval ? client_1.OrderStatus.PENDING_APPROVAL : client_1.OrderStatus.DRAFT;
        const order = await this.prisma.order.create({
            data: {
                orderNo,
                createdById,
                customerId: dto.customerId,
                branchId: dto.branchId || null,
                status: initialStatus,
                isUrgent,
                priority: isUrgent ? 'URGENT' : 'NORMAL',
                deliveryDate: dto.deliveryDate ? new Date(dto.deliveryDate) : undefined,
                deliveryAddress: dto.deliveryAddress || customer.address || undefined,
                customerInstructions: dto.customerInstructions || null,
                paymentTerms: dto.paymentTerms || `NET_${customer.paymentTermsDays || 30}`,
                notes: dto.notes || null,
                subtotal,
                taxAmount,
                totalAmount,
                order_line_items: { create: lineItemsData },
            },
            include: {
                customers: { select: { id: true, name: true, customerId: true, phone: true } },
                order_line_items: {
                    include: {
                        coffee_origins: { select: { id: true, name: true, code: true } },
                        package_sizes: { select: { id: true, name: true, weightKg: true } },
                        packing_materials: { select: { id: true, name: true } },
                    },
                },
                users_orders_createdByIdTousers: { select: { id: true, name: true, email: true } },
            },
        });
        if (initialStatus === client_1.OrderStatus.PENDING_APPROVAL) {
            await this.notifyManagers('NEW_ORDER_SUBMITTED', `New Sales Order ${order.orderNo} submitted for approval by ${order.users_orders_createdByIdTousers.name}. Total: ETB ${totalAmount.toLocaleString()}`, 'Order', order.id);
            await this.notificationsService?.notifyCustomerByCustomerId?.({
                customerId: order.customerId,
                type: 'ORDER',
                priority: 'MEDIUM',
                actionRequired: false,
                category: 'ORDERS',
                dedupeKey: `cust-order-submitted-${order.id}`,
                title: `Order Submitted — ${order.orderNo}`,
                message: `Your order ${order.orderNo} (ETB ${totalAmount.toLocaleString()}) has been submitted and is pending management approval.`,
                entityType: 'Order',
                entityId: order.id,
            });
        }
        return order;
    }
    async findAll(query, userId, userRole) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const { search, status, customerId } = query;
        const skip = (page - 1) * limit;
        let where = {};
        if (userRole === client_1.UserRole.SALES_REP) {
            const myCustomers = await this.prisma.customerSalesRep.findMany({
                where: { userId, isActive: true },
                select: { customerId: true },
            });
            const customerIds = myCustomers.map((c) => c.customerId);
            where.OR = [
                { createdById: userId },
                ...(customerIds.length > 0 ? [{ customerId: { in: customerIds } }] : []),
            ];
        }
        if (status)
            where.status = status;
        if (customerId)
            where.customerId = customerId;
        if (search) {
            where.OR = [
                { orderNo: { contains: search, mode: 'insensitive' } },
                { customers: { name: { contains: search, mode: 'insensitive' } } },
                { deliveryAddress: { contains: search, mode: 'insensitive' } },
            ];
        }
        const [orders, total] = await Promise.all([
            this.prisma.order.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    customers: { select: { id: true, name: true, customerId: true, phone: true } },
                    users_orders_createdByIdTousers: { select: { id: true, name: true } },
                    users_orders_approvedByIdTousers: { select: { id: true, name: true } },
                    _count: { select: { order_line_items: true, inventory_reservations: true } },
                },
            }),
            this.prisma.order.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(orders, total, page, limit);
    }
    async findOne(id) {
        const order = await this.prisma.order.findUnique({
            where: { id },
            include: {
                customers: true,
                customer_branches: true,
                order_line_items: {
                    include: {
                        coffee_origins: true,
                        package_sizes: true,
                        packing_materials: true,
                    },
                },
                users_orders_createdByIdTousers: { select: { id: true, name: true, email: true } },
                users_orders_confirmedByIdTousers: { select: { id: true, name: true, email: true } },
                users_orders_approvedByIdTousers: { select: { id: true, name: true, email: true } },
                users_orders_rejectedByIdTousers: { select: { id: true, name: true, email: true } },
                inventory_reservations: {
                    include: {
                        inventory_lots: {
                            select: {
                                id: true,
                                lotNo: true,
                                type: true,
                                productForm: true,
                                packageCount: true,
                                totalWeightKg: true,
                                availableWeightKg: true,
                                reservedWeightKg: true,
                                warehouses: { select: { id: true, name: true, code: true } },
                            },
                        },
                    },
                },
                delivery_records: true,
                customer_receivables: true,
            },
        });
        if (!order)
            throw new common_1.NotFoundException(`Order '${id}' not found.`);
        return order;
    }
    async getFinishedGoodsAvailability(query) {
        const where = {
            type: 'PACKED',
            isActive: true,
            availableWeightKg: { gt: 0 },
        };
        if (query.productForm)
            where.productForm = query.productForm;
        if (query.originId)
            where.originId = query.originId;
        if (query.roastLevel)
            where.roastLevel = query.roastLevel;
        if (query.packageSizeId)
            where.packageSizeId = query.packageSizeId;
        if (query.packagingMaterialId)
            where.packagingMaterialId = query.packagingMaterialId;
        const matchingLots = await this.prisma.inventoryLot.findMany({
            where,
            orderBy: { createdAt: 'asc' },
            include: {
                coffee_origins: { select: { id: true, name: true, code: true } },
                package_sizes: { select: { id: true, name: true, weightKg: true } },
                packing_materials: { select: { id: true, name: true } },
                warehouses: { select: { id: true, name: true, code: true } },
            },
        });
        const totalAvailablePackages = matchingLots.reduce((s, l) => {
            const pkgWeight = l.package_sizes?.weightKg || (l.totalWeightKg && l.packageCount ? l.totalWeightKg / l.packageCount : 1.0);
            const availPkgs = pkgWeight > 0 ? Math.floor((l.availableWeightKg + 0.0001) / pkgWeight) : (l.packageCount || 0);
            return s + availPkgs;
        }, 0);
        const totalAvailableKg = Number(matchingLots.reduce((s, l) => s + l.availableWeightKg, 0).toFixed(2));
        const requestedQty = Number(query.quantity || 0);
        const isShortage = requestedQty > 0 && totalAvailablePackages < requestedQty;
        const shortageQuantity = isShortage ? requestedQty - totalAvailablePackages : 0;
        return {
            matchingLots,
            totalAvailablePackages,
            totalAvailableKg,
            requestedQuantity: requestedQty,
            isShortage,
            shortageQuantity,
            availabilityStatus: isShortage
                ? totalAvailablePackages > 0
                    ? 'PARTIALLY_AVAILABLE'
                    : 'OUT_OF_STOCK'
                : 'FULLY_AVAILABLE',
        };
    }
    async checkFeasibility(id) {
        const order = await this.findOne(id);
        const checks = await Promise.all(order.order_line_items.map(async (item) => {
            if (item.productForm === 'RAW') {
                const greenLots = await this.prisma.inventoryLot.findMany({
                    where: {
                        type: 'GREEN',
                        originId: item.originId,
                        isActive: true,
                        availableWeightKg: { gt: 0 },
                    },
                });
                const totalAvailKg = Number(greenLots.reduce((s, l) => s + l.availableWeightKg, 0).toFixed(2));
                const isShortage = totalAvailKg < item.weightKg;
                return {
                    lineItemId: item.id,
                    productForm: 'RAW',
                    origin: item.coffee_origins?.name,
                    roastLevel: 'RAW',
                    packageSize: item.package_sizes?.name,
                    packagingMaterial: 'Bulk Green Coffee',
                    requestedPackages: item.quantity,
                    requestedWeightKg: item.weightKg,
                    availablePackages: Math.floor(totalAvailKg),
                    availableWeightKg: totalAvailKg,
                    isShortage,
                    shortagePackages: isShortage ? Math.ceil(item.weightKg - totalAvailKg) : 0,
                    status: isShortage
                        ? totalAvailKg > 0
                            ? 'PARTIALLY_AVAILABLE'
                            : 'OUT_OF_STOCK'
                        : 'FULLY_AVAILABLE',
                    feasible: !isShortage,
                };
            }
            const availability = await this.getFinishedGoodsAvailability({
                productForm: item.productForm,
                originId: item.originId,
                roastLevel: item.roastLevel,
                packageSizeId: item.packageSizeId,
                packagingMaterialId: item.packagingMaterialId || undefined,
                quantity: item.quantity,
            });
            return {
                lineItemId: item.id,
                productForm: item.productForm,
                origin: item.coffee_origins?.name,
                roastLevel: item.roastLevel,
                packageSize: item.package_sizes?.name,
                packagingMaterial: item.packing_materials?.name || 'Standard',
                requestedPackages: item.quantity,
                requestedWeightKg: item.weightKg,
                availablePackages: availability.totalAvailablePackages,
                availableWeightKg: availability.totalAvailableKg,
                isShortage: availability.isShortage,
                shortagePackages: availability.shortageQuantity,
                status: availability.availabilityStatus,
                feasible: !availability.isShortage,
            };
        }));
        const allFeasible = checks.every((c) => c.feasible);
        return {
            orderId: id,
            orderNo: order.orderNo,
            checks,
            allFeasible,
            overallStatus: allFeasible ? 'READY_TO_RESERVE' : 'STOCK_SHORTAGE',
        };
    }
    async submitForApproval(id, userId) {
        const order = await this.findOne(id);
        if (order.status !== client_1.OrderStatus.DRAFT && order.status !== client_1.OrderStatus.REJECTED) {
            throw new common_1.BadRequestException(`Cannot submit order in status "${order.status}" for approval.`);
        }
        if (order.order_line_items.length === 0) {
            throw new common_1.BadRequestException('Cannot submit an order with zero product lines.');
        }
        const updated = await this.prisma.order.update({
            where: { id },
            data: {
                status: client_1.OrderStatus.PENDING_APPROVAL,
                cancellationReason: null,
            },
            include: { customers: true, users_orders_createdByIdTousers: true },
        });
        await this.notifyManagers('NEW_ORDER_SUBMITTED', `Sales Order ${order.orderNo} submitted for manager approval. Total: ETB ${order.totalAmount.toLocaleString()}`, 'Order', order.id);
        await this.notificationsService?.notifyCustomerByCustomerId?.({
            customerId: order.customerId,
            type: 'ORDER',
            priority: 'MEDIUM',
            actionRequired: false,
            category: 'ORDERS',
            dedupeKey: `cust-order-submitted-${order.id}`,
            title: `Order Submitted — ${order.orderNo}`,
            message: `Your order ${order.orderNo} (ETB ${order.totalAmount.toLocaleString()}) has been submitted for management approval.`,
            entityType: 'Order',
            entityId: order.id,
        });
        return updated;
    }
    async approve(id, managerId, dto) {
        const order = await this.findOne(id);
        if (order.status !== client_1.OrderStatus.PENDING_APPROVAL && order.status !== client_1.OrderStatus.DRAFT) {
            throw new common_1.BadRequestException(`Cannot approve order in status "${order.status}". Only PENDING_APPROVAL orders can be approved.`);
        }
        const autoReserve = dto?.autoReserve !== false;
        const approvedOrder = await this.prisma.$transaction(async (tx) => {
            let finalStatus = client_1.OrderStatus.APPROVED;
            let requiresProduction = false;
            if (autoReserve) {
                const reservationResult = await this.reserveInventoryForOrder(order, tx, managerId);
                requiresProduction = !reservationResult.fullyReserved;
                finalStatus = reservationResult.fullyReserved ? client_1.OrderStatus.CONFIRMED : client_1.OrderStatus.APPROVED;
            }
            const updated = await tx.order.update({
                where: { id },
                data: {
                    status: finalStatus,
                    requiresProduction,
                    approvedById: managerId,
                    approvedAt: new Date(),
                    confirmedById: managerId,
                    confirmedAt: new Date(),
                    notes: dto?.notes ? (order.notes ? `${order.notes}\nManager: ${dto.notes}` : `Manager: ${dto.notes}`) : order.notes,
                },
                include: {
                    customers: true,
                    order_line_items: { include: { coffee_origins: true } },
                    inventory_reservations: true,
                },
            });
            if (this.fulfillmentService) {
                await this.fulfillmentService.ensureFulfillmentForOrder(tx, updated.id);
            }
            await tx.notification.updateMany({
                where: { entityType: 'Order', entityId: updated.id, isRead: false, actionRequired: true },
                data: { isRead: true, readAt: new Date() },
            });
            return updated;
        }, { maxWait: 15000, timeout: 35000 });
        if (this.notificationsService) {
            await this.notificationsService.notifyCustomerByCustomerId?.({
                customerId: approvedOrder.customerId,
                type: 'APPROVAL',
                priority: 'MEDIUM',
                actionRequired: false,
                category: 'ORDERS',
                dedupeKey: `cust-order-approved-${approvedOrder.id}`,
                title: `Order Approved — ${approvedOrder.orderNo}`,
                message: approvedOrder.requiresProduction
                    ? `Your order ${approvedOrder.orderNo} has been approved and queued for fresh coffee roasting and packaging.`
                    : `Your order ${approvedOrder.orderNo} has been approved and confirmed from stock for fulfillment preparation.`,
                entityType: 'Order',
                entityId: approvedOrder.id,
            });
            await this.notificationsService.notifyRolesIdempotent({
                roles: [client_1.UserRole.SALES_REP],
                type: 'ORDER',
                priority: approvedOrder.isUrgent ? 'HIGH' : 'LOW',
                actionRequired: false,
                category: 'ORDERS',
                dedupeKey: `order-approved-sales-${approvedOrder.id}`,
                title: `Order Approved — ${approvedOrder.orderNo}`,
                message: `${approvedOrder.isUrgent ? 'URGENT ' : ''}Order ${approvedOrder.orderNo} for ${approvedOrder.customers?.name || 'Customer'} was approved (${approvedOrder.requiresProduction ? 'Production Authorized' : 'Confirmed from Stock'}).`,
                entityType: 'Order',
                entityId: approvedOrder.id,
            });
            if (approvedOrder.requiresProduction) {
                const totalProdKg = approvedOrder.order_line_items.reduce((s, li) => s + Number(li.productionRequiredKg || 0), 0);
                await this.notificationsService.notifyRolesIdempotent({
                    roles: [client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER],
                    type: 'ORDER',
                    priority: approvedOrder.isUrgent ? 'CRITICAL' : 'HIGH',
                    actionRequired: true,
                    category: 'PRODUCTION',
                    dedupeKey: `storekeeper-green-prep-${approvedOrder.id}`,
                    title: approvedOrder.isUrgent
                        ? `URGENT Green Coffee Preparation Required — ${approvedOrder.orderNo}`
                        : `Approved Order Requires Green Preparation — ${approvedOrder.orderNo}`,
                    message: `Approved ${approvedOrder.isUrgent ? 'URGENT ' : ''}order ${approvedOrder.orderNo} (${approvedOrder.customers?.name || 'Customer'}) requires ${totalProdKg.toFixed(1)} kg fresh roasted output. Open Green Prep & Handover to calculate required green coffee, weigh lots, and dispatch to Head Roaster.`,
                    entityType: 'GREEN_HANDOVER',
                    entityId: approvedOrder.id,
                });
                if (approvedOrder.isUrgent) {
                    await this.notificationsService.notifyManagersEvent({
                        type: 'ORDER',
                        priority: 'HIGH',
                        actionRequired: false,
                        category: 'PRODUCTION',
                        dedupeKey: `urgent-prod-auth-${approvedOrder.id}`,
                        title: `Urgent Order Routed to Storekeeper Prep — ${approvedOrder.orderNo}`,
                        message: `Urgent order ${approvedOrder.orderNo} (${totalProdKg.toFixed(1)} kg roasted demand) has been routed to Storekeeper green coffee preparation.`,
                        entityType: 'Order',
                        entityId: approvedOrder.id,
                    });
                }
            }
            else {
                const preferredOriginIds = Array.from(new Set(approvedOrder.order_line_items
                    .filter((li) => li.productForm !== 'RAW' && li.coffee_origins?.isPreferredReserve)
                    .map((li) => li.originId)));
                if (preferredOriginIds.length > 0) {
                    const remainingLots = await this.prisma.inventoryLot.findMany({
                        where: {
                            originId: { in: preferredOriginIds },
                            type: { in: ['ROASTED', 'PACKED'] },
                            isActive: true,
                            availableWeightKg: { gt: 0 },
                        },
                        select: { originId: true, availableWeightKg: true },
                    });
                    for (const originId of preferredOriginIds) {
                        const avail = remainingLots
                            .filter((l) => l.originId === originId)
                            .reduce((s, l) => s + Number(l.availableWeightKg || 0), 0);
                        if (avail < 20) {
                            const deficit = Number((20 - avail).toFixed(2));
                            const originName = approvedOrder.order_line_items.find((li) => li.originId === originId)?.coffee_origins?.name ||
                                'Preferred Origin';
                            await this.notificationsService.notifyRolesIdempotent({
                                roles: [client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER],
                                type: 'STOCK_ALERT',
                                priority: 'HIGH',
                                actionRequired: true,
                                category: 'INVENTORY',
                                dedupeKey: `reserve-depleted-${originId}-${approvedOrder.id}`,
                                title: `Fresh Reserve Deficit — ${originName} (${deficit.toFixed(2)} kg needed)`,
                                message: `Order ${approvedOrder.orderNo} consumed finished ${originName} stock, leaving ${avail.toFixed(2)} kg of the 20 kg fresh roasted reserve target. Replenish ${deficit.toFixed(2)} kg roasted.`,
                                entityType: 'INVENTORYLOT',
                                entityId: originId,
                            });
                        }
                    }
                }
            }
        }
        return approvedOrder;
    }
    async adjustLinePrice(orderId, lineItemId, newUnitPrice, managerId, reason) {
        if (!Number.isFinite(newUnitPrice) || newUnitPrice <= 0) {
            throw new common_1.BadRequestException('New unit price must be a positive number.');
        }
        const order = await this.findOne(orderId);
        if (order.status !== client_1.OrderStatus.PENDING_APPROVAL && order.status !== client_1.OrderStatus.DRAFT) {
            throw new common_1.BadRequestException(`Cannot adjust price for order in status "${order.status}". Only PENDING_APPROVAL or DRAFT orders can be adjusted.`);
        }
        const line = order.order_line_items.find((l) => l.id === lineItemId);
        if (!line) {
            throw new common_1.NotFoundException(`Order line item '${lineItemId}' not found.`);
        }
        const oldUnitPrice = line.unitPrice;
        const roundedPrice = Number(newUnitPrice.toFixed(2));
        const newLineTotal = Number((line.weightKg * roundedPrice).toFixed(2));
        return this.prisma.$transaction(async (tx) => {
            await tx.orderLineItem.update({
                where: { id: lineItemId },
                data: { unitPrice: roundedPrice, lineTotal: newLineTotal },
            });
            const allLines = await tx.orderLineItem.findMany({ where: { orderId } });
            const subtotal = Number(allLines.reduce((s, l) => s + l.lineTotal, 0).toFixed(2));
            const taxAmount = Number((subtotal * 0.15).toFixed(2));
            const totalAmount = Number((subtotal + taxAmount).toFixed(2));
            const noteLine = `[Price Adjusted: ${line.coffee_origins?.name ?? line.originId} ETB ${oldUnitPrice} -> ETB ${roundedPrice}${reason ? ` (${reason})` : ''}]`;
            const updated = await tx.order.update({
                where: { id: orderId },
                data: {
                    subtotal,
                    taxAmount,
                    totalAmount,
                    notes: order.notes ? `${order.notes}\n${noteLine}` : noteLine,
                },
                include: {
                    customers: true,
                    order_line_items: { include: { coffee_origins: true, package_sizes: true, packing_materials: true } },
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerId,
                    action: 'UPDATE',
                    entityType: 'ORDER_PRICE',
                    entityId: orderId,
                    entityNo: order.orderNo,
                    oldValues: { lineItemId, unitPrice: oldUnitPrice, totalAmount: order.totalAmount },
                    newValues: { lineItemId, unitPrice: roundedPrice, totalAmount },
                    notes: noteLine,
                },
            });
            return updated;
        }, { maxWait: 10000, timeout: 25000 });
    }
    async reject(id, managerId, dto) {
        const order = await this.findOne(id);
        if (order.status !== client_1.OrderStatus.PENDING_APPROVAL && order.status !== client_1.OrderStatus.DRAFT) {
            throw new common_1.BadRequestException(`Cannot reject order in status "${order.status}". Only PENDING_APPROVAL orders can be rejected.`);
        }
        if (!dto.reason || dto.reason.trim().length < 5) {
            throw new common_1.BadRequestException('A valid rejection reason (at least 5 characters) is mandatory.');
        }
        const updated = await this.prisma.$transaction(async (tx) => {
            await this.releaseInventoryReservations(id, tx);
            await this.cancelPendingProductionJobs(id, tx);
            return tx.order.update({
                where: { id },
                data: {
                    status: client_1.OrderStatus.REJECTED,
                    requiresProduction: false,
                    rejectedById: managerId,
                    rejectedAt: new Date(),
                    rejectionReason: dto.reason.trim(),
                },
                include: { customers: true, users_orders_createdByIdTousers: true },
            });
        }, { maxWait: 10000, timeout: 25000 });
        await this.notificationsService
            ?.resolveActionableNotifications('Order', order.id)
            .catch(() => { });
        await this.prisma.notification
            .updateMany({
            where: { entityType: 'Order', entityId: order.id, isRead: false, actionRequired: true },
            data: { isRead: true, readAt: new Date() },
        })
            .catch(() => { });
        await this.notificationsService
            ?.notifyCustomerByCustomerId?.({
            customerId: order.customerId,
            type: 'APPROVAL',
            priority: 'HIGH',
            actionRequired: false,
            category: 'ORDERS',
            dedupeKey: `cust-order-rejected-${order.id}`,
            title: `Order Not Approved — ${order.orderNo}`,
            message: `Your order ${order.orderNo} was not approved. Reason: "${dto.reason.trim()}"`,
            entityType: 'Order',
            entityId: order.id,
        })
            .catch(() => { });
        const creatorIsCustomer = order.users_orders_createdByIdTousers && order.users_orders_createdByIdTousers.role === 'CUSTOMER';
        if (!creatorIsCustomer) {
            const existingCreatorNotif = typeof this.prisma.notification.findFirst === 'function'
                ? await this.prisma.notification
                    .findFirst({
                    where: { userId: order.createdById, dedupeKey: `cust-order-rejected-${order.id}` },
                    select: { id: true },
                })
                    .catch(() => null)
                : null;
            if (!existingCreatorNotif) {
                await this.prisma.notification
                    .create({
                    data: {
                        userId: order.createdById,
                        type: client_1.NotificationType.APPROVAL,
                        title: `Order ${order.orderNo} Rejected`,
                        message: `Order ${order.orderNo} was rejected by management: "${dto.reason}"`,
                        entityType: 'Order',
                        entityId: order.id,
                    },
                })
                    .catch(() => { });
            }
        }
        return updated;
    }
    async cancel(id, userId, reason) {
        const order = await this.findOne(id);
        if (order.status === client_1.OrderStatus.CANCELLED) {
            throw new common_1.BadRequestException('Order is already cancelled.');
        }
        if (order.status === client_1.OrderStatus.DELIVERED || order.status === client_1.OrderStatus.PAID) {
            throw new common_1.BadRequestException(`Cannot cancel completed order in status "${order.status}".`);
        }
        const cancelled = await this.prisma.$transaction(async (tx) => {
            await this.releaseInventoryReservations(id, tx);
            await this.cancelPendingProductionJobs(id, tx);
            await this.notificationsService?.resolveActionableNotifications('Order', id, tx);
            return tx.order.update({
                where: { id },
                data: {
                    status: client_1.OrderStatus.CANCELLED,
                    requiresProduction: false,
                    cancellationReason: reason || 'Cancelled by user',
                    cancelledAt: new Date(),
                },
            });
        }, { maxWait: 15000, timeout: 30000 });
        await this.notificationsService
            ?.notifyCustomerByCustomerId?.({
            customerId: order.customerId,
            type: 'ORDER',
            priority: 'HIGH',
            actionRequired: false,
            category: 'ORDERS',
            dedupeKey: `cust-order-cancelled-${order.id}`,
            title: `Order Cancelled — ${order.orderNo}`,
            message: `Your order ${order.orderNo} was cancelled. Reason: ${reason || 'Cancelled'}.`,
            entityType: 'Order',
            entityId: order.id,
        })
            .catch(() => { });
        if (order.status !== client_1.OrderStatus.DRAFT ||
            Number(order.totalAmount || 0) >= 50000) {
            await this.notificationsService?.notifyManagersEvent({
                type: 'ORDER',
                priority: Number(order.totalAmount || 0) >= 50000 ? 'HIGH' : 'MEDIUM',
                actionRequired: false,
                category: 'ORDERS',
                dedupeKey: `order-cancelled-${order.id}`,
                title: `Order Cancelled — ${order.orderNo}`,
                message: `Order ${order.orderNo} for ${order.customers?.name || 'Customer'} (ETB ${Number(order.totalAmount || 0).toLocaleString()}) was cancelled. Reason: ${reason || 'Cancelled by user'}`,
                entityType: 'Order',
                entityId: order.id,
            });
        }
        return cancelled;
    }
    async reserveInventoryForOrder(order, tx, managerId) {
        const existingActiveReservations = await tx.inventoryReservation.findMany({
            where: { orderId: order.id, status: 'ACTIVE' },
            include: { inventory_lots: { select: { originId: true, roastLevel: true, productForm: true, type: true } } },
        });
        let allLinesFullyReserved = true;
        for (const lineItem of order.order_line_items) {
            const requiredKg = lineItem.weightKg;
            const requiredPackages = lineItem.quantity;
            const isRaw = lineItem.productForm === 'RAW';
            const matchingExistingKg = existingActiveReservations
                .filter((r) => isRaw
                ? r.inventory_lots?.type === 'GREEN' && r.inventory_lots?.originId === lineItem.originId
                : r.inventory_lots?.type === 'PACKED' &&
                    r.inventory_lots?.originId === lineItem.originId &&
                    r.inventory_lots?.roastLevel === lineItem.roastLevel &&
                    r.inventory_lots?.productForm === lineItem.productForm)
                .reduce((s, r) => s + Number(r.quantityKg || 0), 0);
            const alreadyReservedKg = Math.min(requiredKg, Math.max(Number(lineItem.reservedFromStockKg || 0), matchingExistingKg));
            let remainingWeightKg = Math.max(0, Number((requiredKg - alreadyReservedKg).toFixed(2)));
            const pkgWeight = requiredPackages > 0 ? requiredKg / requiredPackages : 1;
            let remainingPackages = pkgWeight > 0 ? Math.max(0, Math.round(remainingWeightKg / pkgWeight)) : 0;
            if (remainingWeightKg > 0.05) {
                const matchingLots = await tx.inventoryLot.findMany({
                    where: isRaw
                        ? {
                            type: 'GREEN',
                            originId: lineItem.originId,
                            isActive: true,
                            availableWeightKg: { gt: 0 },
                        }
                        : {
                            type: 'PACKED',
                            productForm: lineItem.productForm,
                            originId: lineItem.originId,
                            roastLevel: lineItem.roastLevel,
                            packageSizeId: lineItem.packageSizeId,
                            ...(lineItem.packagingMaterialId ? { packagingMaterialId: lineItem.packagingMaterialId } : {}),
                            isActive: true,
                            availableWeightKg: { gt: 0 },
                        },
                    orderBy: { createdAt: 'asc' },
                });
                for (const lot of matchingLots) {
                    if (remainingWeightKg <= 0.01)
                        break;
                    const reserveKg = Math.min(lot.availableWeightKg, remainingWeightKg);
                    const lotUnitWeight = (lot.totalWeightKg && lot.packageCount) ? lot.totalWeightKg / lot.packageCount : 1.0;
                    const lotAvailBags = lotUnitWeight > 0 ? Math.floor((lot.availableWeightKg + 0.0001) / lotUnitWeight) : (lot.packageCount || remainingPackages);
                    const reserveBags = Math.min(lotAvailBags, remainingPackages);
                    const updateRes = await tx.inventoryLot.updateMany({
                        where: {
                            id: lot.id,
                            availableWeightKg: { gte: reserveKg },
                        },
                        data: {
                            availableWeightKg: { decrement: reserveKg },
                            reservedWeightKg: { increment: reserveKg },
                        },
                    });
                    if (updateRes.count === 0) {
                        throw new common_1.BadRequestException(`Concurrent reservation conflict on lot ${lot.lotNo}. Stock was allocated by a competing order.`);
                    }
                    await tx.inventoryReservation.create({
                        data: {
                            lotId: lot.id,
                            orderId: order.id,
                            quantityKg: reserveKg,
                            packageCount: reserveBags,
                            status: 'ACTIVE',
                        },
                    });
                    remainingWeightKg -= reserveKg;
                    remainingPackages -= reserveBags;
                }
            }
            const finalReservedKg = Number(Math.max(0, requiredKg - remainingWeightKg).toFixed(2));
            const productionRequiredKg = !isRaw && remainingWeightKg > 0.05 ? Number(remainingWeightKg.toFixed(2)) : 0;
            await tx.orderLineItem.update({
                where: { id: lineItem.id },
                data: {
                    reservedFromStockKg: finalReservedKg,
                    productionRequiredKg,
                },
            });
            if (remainingWeightKg > 0.05) {
                allLinesFullyReserved = false;
                if (!isRaw) {
                    const existingPack = await tx.packingJob.findFirst({
                        where: {
                            orderId: order.id,
                            originId: lineItem.originId,
                            roastLevel: lineItem.roastLevel,
                            productForm: lineItem.productForm,
                        },
                    });
                    if (!existingPack && managerId) {
                        const packCount = await tx.packingJob.count();
                        let pSeq = packCount + 1;
                        let pJobNo = `PKG-ORD-${pSeq}`;
                        while (await tx.packingJob.findUnique({ where: { jobNo: pJobNo } })) {
                            pSeq++;
                            pJobNo = `PKG-ORD-${pSeq}`;
                        }
                        await tx.packingJob.create({
                            data: {
                                jobNo: pJobNo,
                                orderId: order.id,
                                storekeeperById: managerId,
                                packageSizeId: lineItem.packageSizeId,
                                quantity: Math.max(1, Math.round(remainingPackages)),
                                plannedQuantity: Math.max(1, Math.round(remainingPackages)),
                                totalWeightKg: Number(remainingWeightKg.toFixed(2)),
                                productForm: lineItem.productForm,
                                originId: lineItem.originId,
                                roastLevel: lineItem.roastLevel,
                                materialId: lineItem.packagingMaterialId || null,
                                status: 'PENDING',
                                notes: `Order ${order.orderNo} | ${lineItem.productForm} | ${lineItem.roastLevel}`,
                            },
                        });
                    }
                }
            }
        }
        return { fullyReserved: allLinesFullyReserved };
    }
    async releaseInventoryReservations(orderId, tx) {
        const reservations = await tx.inventoryReservation.findMany({
            where: { orderId, status: 'ACTIVE' },
        });
        if (!Array.isArray(reservations) || reservations.length === 0) {
            return;
        }
        for (const res of reservations) {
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
    }
    async cancelPendingProductionJobs(orderId, tx) {
        const handovers = await tx.greenCoffeeHandover.findMany({
            where: {
                orderId,
                status: { in: ['DISPATCHED', 'DISCREPANCY', 'VERIFIED', 'RESOLVED'] },
            },
            include: {
                lots: true,
                roasting_job: { select: { id: true, status: true } },
            },
        });
        for (const h of handovers) {
            const jobStartedOrDone = h.roasting_job && !['PENDING', 'SCHEDULED'].includes(h.roasting_job.status);
            if (jobStartedOrDone)
                continue;
            for (const hl of h.lots || []) {
                await tx.inventoryLot.update({
                    where: { id: hl.inventoryLotId },
                    data: {
                        availableWeightKg: { increment: hl.quantityKg },
                        reservedWeightKg: { decrement: hl.quantityKg },
                    },
                });
            }
            await tx.greenCoffeeHandover.update({
                where: { id: h.id },
                data: { status: 'CANCELLED', resolutionNotes: 'Order cancelled or rejected' },
            });
        }
        const pendingRoastJobs = await tx.roastingJob.findMany({
            where: { orderId, status: { in: ['PENDING', 'SCHEDULED'] } },
            include: { roasting_job_lots: true },
        });
        for (const job of pendingRoastJobs) {
            if (!job.greenHandoverId) {
                for (const jl of job.roasting_job_lots || []) {
                    await tx.inventoryLot.update({
                        where: { id: jl.inventoryLotId },
                        data: {
                            availableWeightKg: { increment: jl.quantityKg },
                            reservedWeightKg: { decrement: jl.quantityKg },
                        },
                    });
                }
            }
            if ((job.roasting_job_lots || []).length > 0) {
                await tx.roastingJobLot.deleteMany({ where: { roastingJobId: job.id } });
            }
        }
        await tx.roastingJob.updateMany({
            where: { orderId, status: { in: ['PENDING', 'SCHEDULED'] } },
            data: { status: 'CANCELLED' },
        });
        await tx.packingJob.updateMany({
            where: { orderId, status: { in: ['PENDING', 'SCHEDULED'] } },
            data: { status: 'CANCELLED' },
        });
        await this.notificationsService?.resolveActionableNotifications('GREEN_HANDOVER', orderId, tx);
    }
    async getOrderReservations(orderId) {
        return this.prisma.inventoryReservation.findMany({
            where: { orderId },
            include: {
                inventory_lots: {
                    select: {
                        id: true,
                        lotNo: true,
                        type: true,
                        productForm: true,
                        originId: true,
                        roastLevel: true,
                        availableWeightKg: true,
                        reservedWeightKg: true,
                        packageCount: true,
                        coffee_origins: { select: { name: true } },
                        package_sizes: { select: { name: true, weightKg: true } },
                        packing_materials: { select: { name: true } },
                    },
                },
            },
            orderBy: { createdAt: 'asc' },
        });
    }
    async getStats() {
        const [totalOrders, statusGroup, revenueAgg, finishedGoods] = await Promise.all([
            this.prisma.order.count(),
            this.prisma.order.groupBy({
                by: ['status'],
                _count: { id: true },
            }),
            this.prisma.order.aggregate({
                _sum: { totalAmount: true },
                where: { status: { notIn: [client_1.OrderStatus.CANCELLED, client_1.OrderStatus.REJECTED] } },
            }),
            this.prisma.inventoryLot.aggregate({
                _sum: { availableWeightKg: true, packageCount: true },
                where: { type: 'PACKED', isActive: true },
            }),
        ]);
        const statusCounts = {};
        for (const g of statusGroup) {
            statusCounts[g.status] = g._count.id;
        }
        return {
            totalOrders,
            totalRevenueETB: revenueAgg._sum.totalAmount || 0,
            statusCounts,
            pendingApprovalCount: statusCounts[client_1.OrderStatus.PENDING_APPROVAL] || 0,
            approvedCount: statusCounts[client_1.OrderStatus.APPROVED] || 0,
            confirmedCount: statusCounts[client_1.OrderStatus.CONFIRMED] || 0,
            deliveredCount: statusCounts[client_1.OrderStatus.DELIVERED] || 0,
            finishedGoodsAvailableKg: finishedGoods._sum.availableWeightKg || 0,
            finishedGoodsAvailablePackages: finishedGoods._sum.packageCount || 0,
        };
    }
    async notifyManagers(_type, message, entityType, entityId) {
        if (this.notificationsService) {
            await this.notificationsService.notifyManagersActionRequired({
                type: 'ORDER',
                priority: 'HIGH',
                category: 'ORDERS',
                dedupeKey: `order-approval-${entityId}`,
                title: 'Order Approval Required',
                message,
                entityType,
                entityId,
            });
            return;
        }
        const managers = await this.prisma.user.findMany({
            where: {
                role: { in: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER] },
                status: 'ACTIVE',
            },
            select: { id: true },
        });
        if (managers.length > 0) {
            await this.prisma.notification.createMany({
                data: managers.map((m) => ({
                    userId: m.id,
                    type: client_1.NotificationType.ORDER,
                    priority: 'HIGH',
                    actionRequired: true,
                    category: 'ORDERS',
                    title: 'Order Approval Required',
                    message,
                    entityType,
                    entityId,
                })),
            }).catch(() => { });
        }
    }
};
exports.OrdersService = OrdersService;
exports.OrdersService = OrdersService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        fulfillment_service_1.FulfillmentService,
        notifications_service_1.NotificationsService])
], OrdersService);
//# sourceMappingURL=orders.service.js.map