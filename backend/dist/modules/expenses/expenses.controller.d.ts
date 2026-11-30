import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class ExpensesController {
    private readonly expensesService;
    constructor(expensesService: ExpensesService);
    getCategories(): Promise<{
        success: boolean;
        data: {
            id: string;
            name: string;
            createdAt: Date;
            isActive: boolean;
        }[];
        message: string;
    }>;
    create(dto: CreateExpenseDto, userId: string, file?: Express.Multer.File): Promise<{
        success: boolean;
        data: {
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
                accountNumber: string;
            } | null;
            expense_categories: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
            };
            users_expense_records_submittedByIdTousers: {
                id: string;
                name: string;
            };
        } & {
            currency: string;
            description: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            amount: number;
            paymentMethod: string | null;
            bankAccountId: string | null;
            receiptUrl: string | null;
            bankTxRef: string | null;
            expenseNo: string;
            categoryId: string;
            expenseDate: Date;
            submittedById: string;
            paidAt: Date | null;
        };
        message: string;
    }>;
    resubmit(id: string, dto: CreateExpenseDto, userId: string, file?: Express.Multer.File): Promise<{
        success: boolean;
        data: {
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
                accountNumber: string;
            } | null;
            expense_categories: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
            };
            users_expense_records_submittedByIdTousers: {
                id: string;
                name: string;
            };
        } & {
            currency: string;
            description: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            amount: number;
            paymentMethod: string | null;
            bankAccountId: string | null;
            receiptUrl: string | null;
            bankTxRef: string | null;
            expenseNo: string;
            categoryId: string;
            expenseDate: Date;
            submittedById: string;
            paidAt: Date | null;
        };
        message: string;
    }>;
    findAll(query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
                accountNumber: string;
            } | null;
            users_expense_records_approvedByIdTousers: {
                id: string;
                name: string;
            } | null;
            expense_categories: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
            };
            users_expense_records_submittedByIdTousers: {
                id: string;
                name: string;
            };
        } & {
            currency: string;
            description: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            amount: number;
            paymentMethod: string | null;
            bankAccountId: string | null;
            receiptUrl: string | null;
            bankTxRef: string | null;
            expenseNo: string;
            categoryId: string;
            expenseDate: Date;
            submittedById: string;
            paidAt: Date | null;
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
    approve(id: string, userId: string): Promise<{
        success: boolean;
        data: ({
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
                accountNumber: string;
            } | null;
            users_expense_records_approvedByIdTousers: {
                id: string;
                name: string;
            } | null;
            expense_categories: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
            };
            users_expense_records_submittedByIdTousers: {
                id: string;
                name: string;
            };
        } & {
            currency: string;
            description: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            amount: number;
            paymentMethod: string | null;
            bankAccountId: string | null;
            receiptUrl: string | null;
            bankTxRef: string | null;
            expenseNo: string;
            categoryId: string;
            expenseDate: Date;
            submittedById: string;
            paidAt: Date | null;
        }) | null;
        message: string;
    }>;
    reject(id: string, userId: string, reason: string): Promise<{
        success: boolean;
        data: ({
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
                accountNumber: string;
            } | null;
            users_expense_records_approvedByIdTousers: {
                id: string;
                name: string;
            } | null;
            expense_categories: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
            };
            users_expense_records_submittedByIdTousers: {
                id: string;
                name: string;
            };
        } & {
            currency: string;
            description: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            amount: number;
            paymentMethod: string | null;
            bankAccountId: string | null;
            receiptUrl: string | null;
            bankTxRef: string | null;
            expenseNo: string;
            categoryId: string;
            expenseDate: Date;
            submittedById: string;
            paidAt: Date | null;
        }) | null;
        message: string;
    }>;
    pay(id: string, body: {
        bankAccountId?: string;
        paymentMethod?: string;
        reference?: string;
    }, userId: string): Promise<{
        success: boolean;
        data: {
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
                accountNumber: string;
            } | null;
            expense_categories: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
            };
        } & {
            currency: string;
            description: string;
            id: string;
            status: import(".prisma/client").$Enums.ApprovalStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            amount: number;
            paymentMethod: string | null;
            bankAccountId: string | null;
            receiptUrl: string | null;
            bankTxRef: string | null;
            expenseNo: string;
            categoryId: string;
            expenseDate: Date;
            submittedById: string;
            paidAt: Date | null;
        };
        message: string;
    }>;
    summary(month: number, year: number): Promise<{
        success: boolean;
        data: {
            total: number;
            byCategory: Record<string, number>;
            count: number;
        };
        message: string;
    }>;
}
