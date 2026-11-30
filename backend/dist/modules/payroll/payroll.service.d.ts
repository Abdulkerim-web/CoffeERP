import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
export declare class PayrollService {
    private readonly prisma;
    private readonly notificationsService?;
    constructor(prisma: PrismaService, notificationsService?: NotificationsService | undefined);
    findAllRuns(query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            _count: {
                payroll_employees: number;
            };
            users_payroll_runs_approvedByIdTousers: {
                name: string;
            } | null;
            users_payroll_runs_preparedByIdTousers: {
                name: string;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            paidAt: Date | null;
            runNo: string;
            periodMonth: number;
            periodYear: number;
            totalGross: number;
            totalDeductions: number;
            totalNet: number;
            preparedById: string;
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
    generatePayroll(month: number, year: number, preparedById: string): Promise<({
        _count: {
            payroll_employees: number;
        };
    } & {
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        approvedById: string | null;
        approvedAt: Date | null;
        paidAt: Date | null;
        runNo: string;
        periodMonth: number;
        periodYear: number;
        totalGross: number;
        totalDeductions: number;
        totalNet: number;
        preparedById: string;
    }) | null>;
    approveRun(id: string, approvedById: string): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.ApprovalStatus;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        approvedById: string | null;
        approvedAt: Date | null;
        paidAt: Date | null;
        runNo: string;
        periodMonth: number;
        periodYear: number;
        totalGross: number;
        totalDeductions: number;
        totalNet: number;
        preparedById: string;
    }>;
    getRunEmployees(runId: string): Promise<{
        id: string;
        employeeId: string;
        createdAt: Date;
        notes: string | null;
        userId: string;
        totalDeductions: number;
        payrollRunId: string;
        employeeName: string;
        basicSalary: number;
        allowances: number;
        grossSalary: number;
        incomeTax: number;
        employeePension: number;
        employerPension: number;
        otherDeductions: number;
        netSalary: number;
        daysWorked: number;
    }[]>;
}
