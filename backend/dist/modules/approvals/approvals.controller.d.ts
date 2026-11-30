import { ApprovalsService } from './approvals.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class ApprovalsController {
    private readonly approvalsService;
    constructor(approvalsService: ApprovalsService);
    findAll(query: PaginationDto & {
        status?: string;
    }): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getCount(): Promise<{
        success: boolean;
        data: {
            pending: number;
        };
        message: string;
    }>;
    getStats(): Promise<{
        success: boolean;
        data: {
            total: number;
            pending: number;
            approved: number;
            rejected: number;
        };
        message: string;
    }>;
    approve(id: string, body: any, userId: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    reject(id: string, body: any, userId: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
}
