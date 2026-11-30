import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
export type NotificationPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export declare class NotificationsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findMyNotifications(userId: string, query: PaginationDto & {
        type?: string;
        isRead?: string;
        priority?: string;
        actionRequired?: string;
        category?: string;
        search?: string;
    }): Promise<{
        success: boolean;
        data: {
            type: import(".prisma/client").$Enums.NotificationType;
            title: string;
            message: string;
            id: string;
            createdAt: Date;
            userId: string;
            entityType: string | null;
            entityId: string | null;
            isRead: boolean;
            priority: string;
            actionRequired: boolean;
            category: string | null;
            dedupeKey: string | null;
            readAt: Date | null;
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPrevPage: boolean;
        };
        message: string;
        timestamp: string;
    }>;
    getUnreadCount(userId: string): Promise<number>;
    getCountByType(userId: string): Promise<Record<string, number>>;
    markRead(id: string, userId: string): Promise<{
        type: import(".prisma/client").$Enums.NotificationType;
        title: string;
        message: string;
        id: string;
        createdAt: Date;
        userId: string;
        entityType: string | null;
        entityId: string | null;
        isRead: boolean;
        priority: string;
        actionRequired: boolean;
        category: string | null;
        dedupeKey: string | null;
        readAt: Date | null;
    } | null>;
    markUnread(id: string, userId: string): Promise<{
        type: import(".prisma/client").$Enums.NotificationType;
        title: string;
        message: string;
        id: string;
        createdAt: Date;
        userId: string;
        entityType: string | null;
        entityId: string | null;
        isRead: boolean;
        priority: string;
        actionRequired: boolean;
        category: string | null;
        dedupeKey: string | null;
        readAt: Date | null;
    } | null>;
    markAllRead(userId: string, type?: string): Promise<import(".prisma/client").Prisma.BatchPayload>;
    create(data: {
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
    }): Promise<{
        type: import(".prisma/client").$Enums.NotificationType;
        title: string;
        message: string;
        id: string;
        createdAt: Date;
        userId: string;
        entityType: string | null;
        entityId: string | null;
        isRead: boolean;
        priority: string;
        actionRequired: boolean;
        category: string | null;
        dedupeKey: string | null;
        readAt: Date | null;
    }>;
    notifyRolesIdempotent(params: {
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
    }): Promise<void>;
    notifyPurchaseOrderCreated(po: {
        id: string;
        orderNo: string;
        quantityKg: number;
        agreedPricePerKg: number;
        totalAmount: number;
        suppliers?: {
            name?: string;
            userId?: string | null;
        } | null;
        purchase_requests?: {
            coffee_origins?: {
                name?: string;
            } | null;
        } | null;
    }): Promise<void>;
    deleteRead(userId: string): Promise<import(".prisma/client").Prisma.BatchPayload>;
    deleteAll(userId: string): Promise<import(".prisma/client").Prisma.BatchPayload>;
    notifyManagersActionRequired(params: {
        type: string;
        title: string;
        message: string;
        entityType: string;
        entityId: string;
        priority?: NotificationPriority;
        category?: string;
        dedupeKey?: string;
    }, tx?: any): Promise<void>;
    notifyManagersEvent(params: {
        type: string;
        title: string;
        message: string;
        entityType: string;
        entityId: string;
        priority?: NotificationPriority;
        actionRequired?: boolean;
        category?: string;
        dedupeKey?: string;
    }, tx?: any): Promise<void>;
    resolveActionableNotifications(entityType: string, entityId: string, tx?: any): Promise<void>;
    notifyCustomerByCustomerId(params: {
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
    }): Promise<number>;
}
