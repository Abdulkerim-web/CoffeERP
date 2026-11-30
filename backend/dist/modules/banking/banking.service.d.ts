import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
export declare class BankingService {
    private readonly prisma;
    private readonly notificationsService?;
    constructor(prisma: PrismaService, notificationsService?: NotificationsService | undefined);
    getAccounts(): Promise<{
        currency: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        notes: string | null;
        bankName: string;
        balance: number;
        accountName: string;
        accountNumber: string;
    }[]>;
    createAccount(data: any): Promise<{
        currency: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        notes: string | null;
        bankName: string;
        balance: number;
        accountName: string;
        accountNumber: string;
    }>;
    getTransactions(accountId: string | undefined, query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            bank_accounts: {
                bankName: string;
                accountName: string;
            };
        } & {
            type: string;
            description: string;
            id: string;
            createdAt: Date;
            balanceAfter: number;
            reference: string | null;
            amount: number;
            bankAccountId: string;
            recordedById: string;
            transactionNo: string;
            transactionDate: Date;
            isReconciled: boolean;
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
    addTransaction(data: any, recordedById: string): Promise<{
        type: string;
        description: string;
        id: string;
        createdAt: Date;
        balanceAfter: number;
        reference: string | null;
        amount: number;
        bankAccountId: string;
        recordedById: string;
        transactionNo: string;
        transactionDate: Date;
        isReconciled: boolean;
    }>;
    getSummary(): Promise<{
        totalBalance: number;
        totalAccounts: number;
        accounts: {
            currency: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            notes: string | null;
            bankName: string;
            balance: number;
            accountName: string;
            accountNumber: string;
        }[];
        recentTransactions: ({
            bank_accounts: {
                bankName: string;
            };
        } & {
            type: string;
            description: string;
            id: string;
            createdAt: Date;
            balanceAfter: number;
            reference: string | null;
            amount: number;
            bankAccountId: string;
            recordedById: string;
            transactionNo: string;
            transactionDate: Date;
            isReconciled: boolean;
        })[];
    }>;
}
