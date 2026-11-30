import { PaginationDto } from '../../common/dto/pagination.dto';
import { HrService } from './hr.service';
export declare class HrController {
    private readonly svc;
    constructor(svc: HrService);
    getSummary(): Promise<{
        success: boolean;
        data: {
            totalEmployees: number;
            activeLeaves: number;
            pendingLeaves: number;
            presentToday: number;
        };
        message: string;
    }>;
    findLeaves(q: PaginationDto): Promise<{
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
    applyLeave(body: any, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    approveLeave(id: string, body: any): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getAttendance(q: any): Promise<{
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
}
