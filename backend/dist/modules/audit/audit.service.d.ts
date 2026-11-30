import { PrismaService } from '../../prisma/prisma.service';
export declare class AuditService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: any): Promise<{
        success: boolean;
        data: ({
            users: {
                name: string;
            } | null;
        } & {
            id: string;
            createdAt: Date;
            notes: string | null;
            userId: string | null;
            ipAddress: string | null;
            userAgent: string | null;
            action: import(".prisma/client").$Enums.AuditAction;
            entityType: string;
            entityId: string | null;
            entityNo: string | null;
            oldValues: import("@prisma/client/runtime/library").JsonValue | null;
            newValues: import("@prisma/client/runtime/library").JsonValue | null;
        })[];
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
    log(data: any): Promise<{
        id: string;
        createdAt: Date;
        notes: string | null;
        userId: string | null;
        ipAddress: string | null;
        userAgent: string | null;
        action: import(".prisma/client").$Enums.AuditAction;
        entityType: string;
        entityId: string | null;
        entityNo: string | null;
        oldValues: import("@prisma/client/runtime/library").JsonValue | null;
        newValues: import("@prisma/client/runtime/library").JsonValue | null;
    } | null>;
}
