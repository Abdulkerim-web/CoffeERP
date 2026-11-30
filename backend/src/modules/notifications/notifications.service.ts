import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

export type NotificationPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMyNotifications(
    userId: string,
    query: PaginationDto & {
      type?: string;
      isRead?: string;
      priority?: string;
      actionRequired?: string;
      category?: string;
      search?: string;
    },
  ) {
    const { type, isRead, priority, actionRequired, category, search } = query;
    const page = Math.max(1, Number((query as any).page) || 1);
    const limit = Math.min(100, Math.max(1, Number((query as any).limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = { userId };
    if (type) where.type = type;
    if (isRead === 'true') where.isRead = true;
    if (isRead === 'false') where.isRead = false;
    if (priority) where.priority = priority;
    if (actionRequired === 'true') where.actionRequired = true;
    if (category) where.category = category;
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
    return paginate(data, total, page, limit);
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, isRead: false } });
  }

  async getCountByType(userId: string): Promise<Record<string, number>> {
    const notifications = await this.prisma.notification.groupBy({
      by: ['type'],
      where: { userId },
      _count: { type: true },
    });

    const countByType: Record<string, number> = {};
    notifications.forEach((n) => {
      countByType[n.type] = n._count.type;
    });

    return countByType;
  }

  async markRead(id: string, userId: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true, readAt: new Date() },
    });
    return this.prisma.notification.findFirst({ where: { id, userId } });
  }

  async markUnread(id: string, userId: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: false, readAt: null },
    });
    return this.prisma.notification.findFirst({ where: { id, userId } });
  }

  async markAllRead(userId: string, type?: string) {
    const where: any = { userId, isRead: false };
    if (type) {
      where.type = type;
    }

    return this.prisma.notification.updateMany({
      where,
      data: { isRead: true, readAt: new Date() },
    });
  }

  async create(data: {
    userId: string;
    type: string;
    title: string;
    message: string;
    entityType?: string;
    entityId?: string;
    priority?: NotificationPriority;
    actionRequired?: boolean;
    category?: string;
    dedupeKey?: string;
  }) {
    return this.prisma.notification.create({ data: data as any });
  }

  /**
   * Idempotently notify all active users matching the given roles.
   * Deduplicates by (userId, dedupeKey) when provided, or (userId, entityType, entityId, title).
   */
  async notifyRolesIdempotent(params: {
    roles: UserRole[];
    type: string;
    title: string;
    message: string;
    entityType: string;
    entityId: string;
    priority?: NotificationPriority;
    actionRequired?: boolean;
    category?: string;
    dedupeKey?: string;
    tx?: any;
  }): Promise<void> {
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
                type: params.type as any,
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
          } catch (createErr: any) {
            if (createErr?.code !== 'P2002') throw createErr;
          }
        }
      }
    } catch (err) {
      console.warn('[NotificationsService] notifyRolesIdempotent failed:', (err as Error)?.message);
    }
  }

  /**
   * Stage 1: Notify Manager, Storekeeper, Operational Users, and Supplier
   * when an approved Purchase Order is created and sent to the supplier.
   */
  async notifyPurchaseOrderCreated(po: {
    id: string;
    orderNo: string;
    quantityKg: number;
    agreedPricePerKg: number;
    totalAmount: number;
    suppliers?: { name?: string; userId?: string | null } | null;
    purchase_requests?: { coffee_origins?: { name?: string } | null } | null;
  }): Promise<void> {
    const supplierName = po.suppliers?.name || 'Supplier';
    const originName = po.purchase_requests?.coffee_origins?.name || 'Green Coffee';
    const qty = po.quantityKg.toLocaleString();
    const total = po.totalAmount.toLocaleString();

    await Promise.all([
      this.notifyRolesIdempotent({
        roles: [UserRole.STORE_KEEPER],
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
        roles: [UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER],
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
        roles: [UserRole.INVENTORY_MANAGER],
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
      } catch {
        // Non-critical
      }
    }
  }

  async deleteRead(userId: string) {
    return this.prisma.notification.deleteMany({
      where: { userId, isRead: true },
    });
  }

  async deleteAll(userId: string) {
    return this.prisma.notification.deleteMany({
      where: { userId },
    });
  }

  /**
   * Centralized Manager approval notification helper.
   */
  async notifyManagersActionRequired(
    params: {
      type: string;
      title: string;
      message: string;
      entityType: string;
      entityId: string;
      priority?: NotificationPriority;
      category?: string;
      dedupeKey?: string;
    },
    tx?: any,
  ): Promise<void> {
    await this.notifyManagersEvent(
      {
        ...params,
        priority: params.priority || 'HIGH',
        actionRequired: true,
      },
      tx,
    );
  }

  /**
   * Centralized Manager event notification helper (approvals, exceptions, alerts, milestones).
   */
  async notifyManagersEvent(
    params: {
      type: string;
      title: string;
      message: string;
      entityType: string;
      entityId: string;
      priority?: NotificationPriority;
      actionRequired?: boolean;
      category?: string;
      dedupeKey?: string;
    },
    tx?: any,
  ): Promise<void> {
    const db = tx || this.prisma;
    const managers = await db.user.findMany({
      where: {
        role: { in: [UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER] },
        status: 'ACTIVE',
      },
      select: { id: true },
    });

    if (!managers || managers.length === 0) {
      console.warn(
        `[NotificationsService] No active GENERAL_MANAGER or OPERATIONS_MANAGER found for ${params.entityType}:${params.entityId}`,
      );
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
              type: params.type as any,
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
        } catch (createErr: any) {
          // Concurrent insert hit partial unique index (userId, dedupeKey) WHERE isRead = false
          if (createErr?.code !== 'P2002') throw createErr;
        }
      }
    }
  }

  /**
   * Resolves unread actionable notifications for (entityType, entityId) as read
   * once the approval, rejection, return, or resolution is completed.
   */
  async resolveActionableNotifications(
    entityType: string,
    entityId: string,
    tx?: any,
  ): Promise<void> {
    const db = tx || this.prisma;
    await db.notification.updateMany({
      where: { entityType, entityId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  /**
   * Idempotently notify active Customer Portal users belonging strictly to `customerId`.
   * Deduplicates across both read and unread notifications when `dedupeKey` is supplied
   * so event retries never create duplicate order/delivery notifications.
   */
  async notifyCustomerByCustomerId(params: {
    customerId: string;
    type: string;
    title: string;
    message: string;
    entityType?: string;
    entityId: string;
    priority?: NotificationPriority;
    actionRequired?: boolean;
    category?: string;
    dedupeKey?: string;
    tx?: any;
  }): Promise<number> {
    if (!params.customerId) return 0;
    const db = params.tx || this.prisma;
    const entityType = params.entityType || 'Order';

    try {
      const users = await db.user.findMany({
        where: {
          portal_customer_id: params.customerId,
          role: UserRole.CUSTOMER,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          portal_customer: { select: { isActive: true, portalIsActive: true } },
        },
      });

      const eligibleUsers = (users || []).filter(
        (u: any) =>
          !u.portal_customer ||
          (u.portal_customer.isActive !== false && u.portal_customer.portalIsActive !== false),
      );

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
                type: params.type as any,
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
          } catch (createErr: any) {
            if (createErr?.code !== 'P2002') throw createErr;
          }
        }
      }
      return createdCount;
    } catch (err) {
      if (params.tx) throw err;
      console.warn('[NotificationsService] notifyCustomerByCustomerId failed:', (err as Error)?.message);
      return 0;
    }
  }
}
