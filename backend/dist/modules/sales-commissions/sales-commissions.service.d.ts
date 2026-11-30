import { PrismaService } from '../../prisma/prisma.service';
import { CommissionStatus, Prisma } from '@prisma/client';
import { PayCommissionDto } from './dto/sales-commissions.dto';
export declare class SalesCommissionsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getCommissionRateBps(tx?: Prisma.TransactionClient): Promise<number>;
    accrueCommissionForPaymentTx(tx: Prisma.TransactionClient, paymentTxn: {
        id: string;
        customerId: string;
        receivableId: string;
        amount: number;
        paymentDate: Date;
    }): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.CommissionStatus;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        salesRepresentativeId: string;
        paidAmount: Prisma.Decimal;
        commissionNo: string;
        paymentTransactionId: string;
        receivableId: string;
        paymentDate: Date;
        paymentAmount: Prisma.Decimal;
        commissionRate: Prisma.Decimal;
        commissionAmount: Prisma.Decimal;
        outstandingAmount: Prisma.Decimal;
        reversedAt: Date | null;
        reversalReason: string | null;
        reversedById: string | null;
    } | null>;
    reverseCommissionForPayment(paymentTransactionId: string, reason: string, userId: string): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.CommissionStatus;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        salesRepresentativeId: string;
        paidAmount: Prisma.Decimal;
        commissionNo: string;
        paymentTransactionId: string;
        receivableId: string;
        paymentDate: Date;
        paymentAmount: Prisma.Decimal;
        commissionRate: Prisma.Decimal;
        commissionAmount: Prisma.Decimal;
        outstandingAmount: Prisma.Decimal;
        reversedAt: Date | null;
        reversalReason: string | null;
        reversedById: string | null;
    }>;
    getDashboardSummary(): Promise<{
        commissionRatePercent: number;
        totalAttributedCustomerSales: number;
        totalAttributedPaymentsCollected: number;
        totalCommissionAccrued: number;
        totalCommissionPaid: number;
        totalCommissionOutstanding: number;
        repsWithOutstandingBalance: number;
        activeRepsCount: number;
        attributedCustomersCount: number;
    }>;
    getLedger(query: {
        page?: number;
        limit?: number;
        search?: string;
        salesRepresentativeId?: string;
        customerId?: string;
        status?: CommissionStatus;
        fromDate?: string;
        toDate?: string;
        sortBy?: string;
        order?: 'asc' | 'desc';
    }): Promise<{
        success: boolean;
        data: {
            paymentAmount: number;
            commissionRate: number;
            commissionAmount: number;
            paidAmount: number;
            outstandingAmount: number;
            customer: {
                id: string;
                name: string;
                customerId: string;
            };
            sales_representative: {
                id: string;
                status: import(".prisma/client").$Enums.UserStatus;
                repCode: string;
                fullName: string;
            };
            allocations: ({
                commission_payment: {
                    id: string;
                    reference: string | null;
                    paymentMethod: string;
                    paymentDate: Date;
                    settlementNo: string;
                };
            } & {
                id: string;
                createdAt: Date;
                salesCommissionId: string;
                commissionPaymentId: string;
                allocatedAmount: Prisma.Decimal;
            })[];
            payment_transaction: {
                id: string;
                reference: string | null;
                paymentDate: Date;
                paymentNo: string;
                method: string;
            };
            receivable: {
                id: string;
                invoiceNo: string;
            };
            id: string;
            status: import(".prisma/client").$Enums.CommissionStatus;
            createdAt: Date;
            updatedAt: Date;
            customerId: string;
            salesRepresentativeId: string;
            commissionNo: string;
            paymentTransactionId: string;
            receivableId: string;
            paymentDate: Date;
            reversedAt: Date | null;
            reversalReason: string | null;
            reversedById: string | null;
        }[];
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
    getRepresentativeOutstanding(repId: string): Promise<{
        representative: {
            id: string;
            phone: string;
            status: import(".prisma/client").$Enums.UserStatus;
            repCode: string;
            fullName: string;
        };
        totalOutstanding: number;
        commissions: {
            paymentAmount: number;
            commissionRate: number;
            commissionAmount: number;
            paidAmount: number;
            outstandingAmount: number;
            customer: {
                id: string;
                name: string;
                customerId: string;
            };
            payment_transaction: {
                id: string;
                paymentDate: Date;
                paymentNo: string;
            };
            receivable: {
                id: string;
                invoiceNo: string;
            };
            id: string;
            status: import(".prisma/client").$Enums.CommissionStatus;
            createdAt: Date;
            updatedAt: Date;
            customerId: string;
            salesRepresentativeId: string;
            commissionNo: string;
            paymentTransactionId: string;
            receivableId: string;
            paymentDate: Date;
            reversedAt: Date | null;
            reversalReason: string | null;
            reversedById: string | null;
        }[];
    }>;
    payCommission(dto: PayCommissionDto, recordedById: string): Promise<{
        totalAmount: number;
        allocations: {
            allocatedAmount: number;
            sales_commission: {
                commissionAmount: number;
                paidAmount: number;
                outstandingAmount: number;
                customer: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                id: string;
                status: import(".prisma/client").$Enums.CommissionStatus;
                commissionNo: string;
            };
            id: string;
            createdAt: Date;
            salesCommissionId: string;
            commissionPaymentId: string;
        }[];
        sales_representative: {
            id: string;
            repCode: string;
            fullName: string;
        };
        recorded_by: {
            id: string;
            email: string;
            name: string;
        };
        id: string;
        createdAt: Date;
        salesRepresentativeId: string;
        notes: string | null;
        reference: string | null;
        paymentMethod: string;
        paymentDate: Date;
        recordedById: string;
        settlementNo: string;
    }>;
    private getPaymentByIdTx;
    getPaymentHistory(query: {
        page?: number;
        limit?: number;
        salesRepresentativeId?: string;
        search?: string;
    }): Promise<{
        success: boolean;
        data: {
            totalAmount: number;
            allocations: {
                allocatedAmount: number;
                sales_commission: {
                    customer: {
                        id: string;
                        name: string;
                    };
                    id: string;
                    commissionNo: string;
                };
                id: string;
                createdAt: Date;
                salesCommissionId: string;
                commissionPaymentId: string;
            }[];
            sales_representative: {
                id: string;
                repCode: string;
                fullName: string;
            };
            recorded_by: {
                id: string;
                email: string;
                name: string;
            };
            id: string;
            createdAt: Date;
            salesRepresentativeId: string;
            notes: string | null;
            reference: string | null;
            paymentMethod: string;
            paymentDate: Date;
            recordedById: string;
            settlementNo: string;
        }[];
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
    getPaymentById(id: string): Promise<{
        totalAmount: number;
        allocations: {
            allocatedAmount: number;
            sales_commission: {
                commissionAmount: number;
                paidAmount: number;
                outstandingAmount: number;
                customer: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                id: string;
                status: import(".prisma/client").$Enums.CommissionStatus;
                commissionNo: string;
            };
            id: string;
            createdAt: Date;
            salesCommissionId: string;
            commissionPaymentId: string;
        }[];
        sales_representative: {
            id: string;
            repCode: string;
            fullName: string;
        };
        recorded_by: {
            id: string;
            email: string;
            name: string;
        };
        id: string;
        createdAt: Date;
        salesRepresentativeId: string;
        notes: string | null;
        reference: string | null;
        paymentMethod: string;
        paymentDate: Date;
        recordedById: string;
        settlementNo: string;
    }>;
}
