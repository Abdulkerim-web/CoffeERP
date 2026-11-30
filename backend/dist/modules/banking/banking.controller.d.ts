import { PaginationDto } from '../../common/dto/pagination.dto';
import { BankingService } from './banking.service';
export declare class BankingController {
    private readonly svc;
    constructor(svc: BankingService);
    getAccounts(): Promise<{
        success: boolean;
        data: {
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
        message: string;
    }>;
    createAccount(body: any): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getSummary(): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getTransactions(accountId: string, q: PaginationDto): Promise<{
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
    addTransaction(body: any, uid: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
}
