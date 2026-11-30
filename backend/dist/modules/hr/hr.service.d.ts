import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
export declare class HrService {
    private readonly prisma;
    private readonly notificationsService?;
    constructor(prisma: PrismaService, notificationsService?: NotificationsService | undefined);
    findAllLeaves(query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            users_leave_requests_userIdTousers: {
                employeeId: string;
                name: string;
                department: string;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            requestNo: string;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            reason: string;
            leaveType: import(".prisma/client").$Enums.LeaveType;
            startDate: Date;
            endDate: Date;
            daysRequested: number;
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
    applyLeave(data: any, userId: string): Promise<{
        users_leave_requests_userIdTousers: {
            name: string;
        };
    } & {
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        requestNo: string;
        approvedById: string | null;
        approvedAt: Date | null;
        rejectionReason: string | null;
        reason: string;
        leaveType: import(".prisma/client").$Enums.LeaveType;
        startDate: Date;
        endDate: Date;
        daysRequested: number;
    }>;
    approveLeave(id: string, approved: boolean, reason?: string): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        requestNo: string;
        approvedById: string | null;
        approvedAt: Date | null;
        rejectionReason: string | null;
        reason: string;
        leaveType: import(".prisma/client").$Enums.LeaveType;
        startDate: Date;
        endDate: Date;
        daysRequested: number;
    }>;
    getAttendance(query: any): Promise<{
        success: boolean;
        data: ({
            users: {
                employeeId: string;
                name: string;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            notes: string | null;
            userId: string;
            date: Date;
            checkIn: Date | null;
            checkOut: Date | null;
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
    getHrSummary(): Promise<{
        totalEmployees: number;
        activeLeaves: number;
        pendingLeaves: number;
        presentToday: number;
    }>;
}
