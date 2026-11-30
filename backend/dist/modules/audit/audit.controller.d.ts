import { AuditService } from './audit.service';
export declare class AuditController {
    private readonly svc;
    constructor(svc: AuditService);
    findAll(q: any): Promise<{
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
}
