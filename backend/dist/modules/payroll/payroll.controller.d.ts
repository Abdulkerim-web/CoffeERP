import { PaginationDto } from '../../common/dto/pagination.dto';
import { PayrollService } from './payroll.service';
export declare class PayrollController {
    private readonly svc;
    constructor(svc: PayrollService);
    findAll(q: PaginationDto): Promise<{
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
    generate(body: {
        month: number;
        year: number;
    }, uid: string): Promise<{
        success: boolean;
        data: ({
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
        }) | null;
        message: string;
    }>;
    approve(id: string, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getEmployees(id: string): Promise<{
        success: boolean;
        data: {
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
        }[];
        message: string;
    }>;
}
