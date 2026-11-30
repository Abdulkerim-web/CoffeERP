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
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let NotificationsService = class NotificationsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findMyNotifications(userId, query) {
        const { type, isRead, priority, actionRequired, category, search } = query;
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = { userId };
        if (type)
            where.type = type;
        if (isRead === 'true')
            where.isRead = true;
        if (isRead === 'false')
            where.isRead = false;
        if (priority)
            where.priority = priority;
        if (actionRequired === 'true')
            where.actionRequired = true;
        if (category)
            where.category = category;
        if (search && search.trim()) {
            where.OR = [
                { title: { contains: search.trim(), mode: 'insensitive' } },
                { message: { contains: search.trim(), mode: 'insensitive' } },
            ];
        }
        const [data, total] = await Promise.all([
            this.prisma.notification.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.notification.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getUnreadCount(userId) {
        return this.prisma.notification.count({ where: { userId, isRead: false } });
    }
    async getCountByType(userId) {
        const notifications = await this.prisma.notification.groupBy({
            by: ['type'],
            where: { userId },
            _count: { type: true },
        });
        const countByType = {};
        notifications.forEach((n) => {
            countByType[n.type] = n._count.type;
        });
        return countByType;
    }
    async markRead(id, userId) {
        await this.prisma.notification.updateMany({
            where: { id, userId },
            data: { isRead: true, readAt: new Date() },
        });
        return this.prisma.notification.findFirst({ where: { id, userId } });
    }
    async markUnread(id, userId) {
        await this.prisma.notification.updateMany({
            where: { id, userId },
            data: { isRead: false, readAt: null },
        });
        return this.prisma.notification.findFirst({ where: { id, userId } });
    }
    async markAllRead(userId, type) {
        const where = { userId, isRead: false };
        if (type) {
            where.type = type;
        }
        return this.prisma.notification.updateMany({
            where,
            data: { isRead: true, readAt: new Date() },
        });
    }
    async create(data) {
        return this.prisma.notification.create({ data: data });
    }
    async notifyRolesIdempotent(params) {
        const db = params.tx || this.prisma;
        try {
            const users = await db.user.findMany({
                where: { role: { in: params.roles }, status: 'ACTIVE' },
                select: { id: true },
            });
            for (const u of users) {
                const dedupeWhere = params.dedupeKey
                    ? { userId: u.id, dedupeKey: params.dedupeKey, isRead: false }
                    : {
                        userId: u.id,
                        entityType: params.entityType,
                        entityId: params.entityId,
                        title: params.title,
                    };
                const existing = await db.notification.findFirst({
                    where: dedupeWhere,
                    select: { id: true },
                });
                if (!existing) {
                    try {
                        await db.notification.create({
                            data: {
                                userId: u.id,
                                type: params.type,
                                priority: params.priority || 'MEDIUM',
                                actionRequired: params.actionRequired ?? false,
                                category: params.category || null,
                                dedupeKey: params.dedupeKey || null,
                                title: params.title,
                                message: params.message,
                                entityType: params.entityType,
                                entityId: params.entityId,
                            },
                        });
                    }
                    catch (createErr) {
                        if (createErr?.code !== 'P2002')
                            throw createErr;
                    }
                }
            }
        }
        catch (err) {
            console.warn('[NotificationsService] notifyRolesIdempotent failed:', err?.message);
        }
    }
    async notifyPurchaseOrderCreated(po) {
        const supplierName = po.suppliers?.name || 'Supplier';
        const originName = po.purchase_requests?.coffee_origins?.name || 'Green Coffee';
        const qty = po.quantityKg.toLocaleString();
        const total = po.totalAmount.toLocaleString();
        await Promise.all([
            this.notifyRolesIdempotent({
                roles: [client_1.UserRole.STORE_KEEPER],
                type: 'PURCHASE_ORDER',
                priority: 'HIGH',
                actionRequired: true,
                category: 'RECEIVING',
                title: `New Purchase Order Awaiting Receiving — ${po.orderNo}`,
                message: `[Stage 1: PO Approved] Purchase Order ${po.orderNo} for ${qty} kg of ${originName} from ${supplierName} (ETB ${total}) has been approved and sent to the supplier. Prepare for physical receiving.`,
                entityType: 'PURCHASE_ORDER',
                entityId: po.id,
            }),
            this.notifyRolesIdempotent({
                roles: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER],
                type: 'PURCHASE_ORDER',
                priority: 'LOW',
                actionRequired: false,
                category: 'PROCUREMENT',
                title: `Purchase Order Approved & Sent — ${po.orderNo}`,
                message: `[Stage 1: PO Approved] Purchase Order ${po.orderNo} (${qty} kg ${originName}, ${supplierName}, ETB ${total}) has been approved and sent to the supplier.`,
                entityType: 'PURCHASE_ORDER',
                entityId: po.id,
            }),
            this.notifyRolesIdempotent({
                roles: [client_1.UserRole.INVENTORY_MANAGER],
                type: 'PURCHASE_ORDER',
                priority: 'MEDIUM',
                actionRequired: false,
                category: 'INVENTORY',
                title: `Approved PO Awaiting Delivery — ${po.orderNo}`,
                message: `[Stage 1: PO Approved] ${po.orderNo} from ${supplierName} (${qty} kg ${originName}, ETB ${total}) is approved and awaiting delivery/receiving.`,
                entityType: 'PURCHASE_ORDER',
                entityId: po.id,
            }),
        ]);
        if (po.suppliers?.userId) {
            try {
                const existing = await this.prisma.notification.findFirst({
                    where: {
                        userId: po.suppliers.userId,
                        entityType: 'PURCHASE_ORDER',
                        entityId: po.id,
                    },
                    select: { id: true },
                });
                if (!existing) {
                    await this.prisma.notification.create({
                        data: {
                            userId: po.suppliers.userId,
                            type: 'PURCHASE_ORDER',
                            priority: 'HIGH',
                            actionRequired: true,
                            category: 'PROCUREMENT',
                            title: `Purchase Order Created — ${po.orderNo}`,
                            message: `Purchase Order ${po.orderNo} has been created for ${qty} kg of ${originName} at ETB ${po.agreedPricePerKg}/kg. Total: ETB ${total}.`,
                            entityType: 'PURCHASE_ORDER',
                            entityId: po.id,
                        },
                    });
                }
            }
            catch {
            }
        }
    }
    async deleteRead(userId) {
        return this.prisma.notification.deleteMany({
            where: { userId, isRead: true },
        });
    }
    async deleteAll(userId) {
        return this.prisma.notification.deleteMany({
            where: { userId },
        });
    }
    async notifyManagersActionRequired(params, tx) {
        await this.notifyManagersEvent({
            ...params,
            priority: params.priority || 'HIGH',
            actionRequired: true,
        }, tx);
    }
    async notifyManagersEvent(params, tx) {
        const db = tx || this.prisma;
        const managers = await db.user.findMany({
            where: {
                role: { in: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER] },
                status: 'ACTIVE',
            },
            select: { id: true },
        });
        if (!managers || managers.length === 0) {
            console.warn(`[NotificationsService] No active GENERAL_MANAGER or OPERATIONS_MANAGER found for ${params.entityType}:${params.entityId}`);
            return;
        }
        for (const m of managers) {
            const dedupeWhere = params.dedupeKey
                ? { userId: m.id, dedupeKey: params.dedupeKey, isRead: false }
                : {
                    userId: m.id,
                    entityType: params.entityType,
                    entityId: params.entityId,
                    title: params.title,
                    isRead: false,
                };
            const existingUnread = await db.notification.findFirst({
                where: dedupeWhere,
                select: { id: true },
            });
            if (!existingUnread) {
                try {
                    await db.notification.create({
                        data: {
                            userId: m.id,
                            type: params.type,
                            priority: params.priority || 'MEDIUM',
                            actionRequired: params.actionRequired ?? false,
                            category: params.category || null,
                            dedupeKey: params.dedupeKey || null,
                            title: params.title,
                            message: params.message,
                            entityType: params.entityType,
                            entityId: params.entityId,
                        },
                    });
                }
                catch (createErr) {
                    if (createErr?.code !== 'P2002')
                        throw createErr;
                }
            }
        }
    }
    async resolveActionableNotifications(entityType, entityId, tx) {
        const db = tx || this.prisma;
        await db.notification.updateMany({
            where: { entityType, entityId, isRead: false },
            data: { isRead: true, readAt: new Date() },
        });
    }
    async notifyCustomerByCustomerId(params) {
        if (!params.customerId)
            return 0;
        const db = params.tx || this.prisma;
        const entityType = params.entityType || 'Order';
        try {
            const users = await db.user.findMany({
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
            let createdCount = 0;
            for (const u of eligibleUsers) {
                const dedupeWhere = params.dedupeKey
                    ? { userId: u.id, dedupeKey: params.dedupeKey }
                    : {
                        userId: u.id,
                        entityType,
                        entityId: params.entityId,
                        title: params.title,
                    };
                const existing = await db.notification.findFirst({
                    where: dedupeWhere,
                    select: { id: true },
                });
                if (!existing) {
                    try {
                        await db.notification.create({
                            data: {
                                userId: u.id,
                                type: params.type,
                                priority: params.priority || 'MEDIUM',
                                actionRequired: params.actionRequired ?? false,
                                category: params.category || 'ORDERS',
                                dedupeKey: params.dedupeKey || null,
                                title: params.title,
                                message: params.message,
                                entityType,
                                entityId: params.entityId,
                            },
                        });
                        createdCount++;
                    }
                    catch (createErr) {
                        if (createErr?.code !== 'P2002')
                            throw createErr;
                    }
                }
            }
            return createdCount;
        }
        catch (err) {
            if (params.tx)
                throw err;
            console.warn('[NotificationsService] notifyCustomerByCustomerId failed:', err?.message);
            return 0;
        }
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map