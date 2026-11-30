import { NotificationsService } from './notifications.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
declare class NotificationQueryDto extends PaginationDto {
    type?: string;
    isRead?: string;
    priority?: string;
    actionRequired?: string;
    category?: string;
    search?: string;
}
export declare class NotificationsController {
    private readonly notificationsService;
    constructor(notificationsService: NotificationsService);
    findMine(userId: string, query: NotificationQueryDto): Promise<{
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
    unreadCount(userId: string): Promise<{
        success: boolean;
        data: {
            count: number;
        };
        message: string;
    }>;
    countByType(userId: string): Promise<{
        success: boolean;
        data: Record<string, number>;
        message: string;
    }>;
    markRead(id: string, userId: string): Promise<{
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
        } | null;
        message: string;
    }>;
    markUnread(id: string, userId: string): Promise<{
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
        } | null;
        message: string;
    }>;
    markAllRead(userId: string, type?: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
    deleteRead(userId: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
    deleteAll(userId: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
}
export {};
