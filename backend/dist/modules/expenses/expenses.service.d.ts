import { PrismaService } from '../../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
export declare class ExpensesService {
    private readonly prisma;
    private readonly notificationsService?;
    constructor(prisma: PrismaService, notificationsService?: NotificationsService | undefined);
    getCategories(): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        isActive: boolean;
    }[]>;
    create(dto: CreateExpenseDto, submittedById: string): Promise<{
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
    approve(id: string, approvedById: string): Promise<({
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
    }) | null>;
    reject(id: string, approvedById: string, reason: string): Promise<({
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
    }) | null>;
    resubmit(id: string, dto: CreateExpenseDto, accountantId: string): Promise<{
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
    }>;
    markPaid(id: string, dto?: {
        bankAccountId?: string;
        paymentMethod?: string;
        reference?: string;
    }, userId?: string): Promise<{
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
    }>;
    getSummary(month: number, year: number): Promise<{
        total: number;
        byCategory: Record<string, number>;
        count: number;
    }>;
}
