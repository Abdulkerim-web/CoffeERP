import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class ApprovalsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: PaginationDto & {
        status?: string;
    }): Promise<{
        success: boolean;
        data: ({
            users_approvals_actionedByIdTousers: {
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            users_approvals_requestedByIdTousers: {
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
        } & {
            description: string | null;
            title: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            entityType: string;
            entityId: string;
            entityNo: string;
            requestedById: string;
            rejectionReason: string | null;
            actionedById: string | null;
            actionedAt: Date | null;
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
    findPending(query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            users_approvals_actionedByIdTousers: {
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            users_approvals_requestedByIdTousers: {
                employeeId: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
        } & {
            description: string | null;
            title: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            entityType: string;
            entityId: string;
            entityNo: string;
            requestedById: string;
            rejectionReason: string | null;
            actionedById: string | null;
            actionedAt: Date | null;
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
    getStats(): Promise<{
        total: number;
        pending: number;
        approved: number;
        rejected: number;
    }>;
    getPendingCount(): Promise<number>;
    approve(id: string, actionedById: string, comments?: string): Promise<{
        description: string | null;
        title: string;
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        entityType: string;
        entityId: string;
        entityNo: string;
        requestedById: string;
        rejectionReason: string | null;
        actionedById: string | null;
        actionedAt: Date | null;
    }>;
    reject(id: string, actionedById: string, reason: string): Promise<{
        description: string | null;
        title: string;
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        entityType: string;
        entityId: string;
        entityNo: string;
        requestedById: string;
        rejectionReason: string | null;
        actionedById: string | null;
        actionedAt: Date | null;
    }>;
}
