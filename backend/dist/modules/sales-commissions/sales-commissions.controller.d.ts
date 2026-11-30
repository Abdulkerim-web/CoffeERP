import { CommissionStatus } from '@prisma/client';
import { SalesCommissionsService } from './sales-commissions.service';
import { PayCommissionDto, ReverseCommissionDto } from './dto/sales-commissions.dto';
export declare class SalesCommissionsController {
    private readonly commissionsService;
    constructor(commissionsService: SalesCommissionsService);
    getDashboard(): Promise<{
        success: boolean;
        data: {
            commissionRatePercent: number;
            totalAttributedCustomerSales: number;
            totalAttributedPaymentsCollected: number;
            totalCommissionAccrued: number;
            totalCommissionPaid: number;
            totalCommissionOutstanding: number;
            repsWithOutstandingBalance: number;
            activeRepsCount: number;
            attributedCustomersCount: number;
        };
        message: string;
    }>;
    getLedger(page?: number, limit?: number, search?: string, salesRepresentativeId?: string, customerId?: string, status?: CommissionStatus, fromDate?: string, toDate?: string, sortBy?: string, order?: 'asc' | 'desc'): Promise<{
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
                allocatedAmount: import("@prisma/client/runtime/library").Decimal;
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
    getRepOutstanding(repId: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    pay(dto: PayCommissionDto, userId: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    reverse(paymentTransactionId: string, dto: ReverseCommissionDto, userId: string): Promise<{
        success: boolean;
        data: {
            id: string;
            status: import(".prisma/client").$Enums.CommissionStatus;
            createdAt: Date;
            updatedAt: Date;
            customerId: string;
            salesRepresentativeId: string;
            paidAmount: import("@prisma/client/runtime/library").Decimal;
            commissionNo: string;
            paymentTransactionId: string;
            receivableId: string;
            paymentDate: Date;
            paymentAmount: import("@prisma/client/runtime/library").Decimal;
            commissionRate: import("@prisma/client/runtime/library").Decimal;
            commissionAmount: import("@prisma/client/runtime/library").Decimal;
            outstandingAmount: import("@prisma/client/runtime/library").Decimal;
            reversedAt: Date | null;
            reversalReason: string | null;
            reversedById: string | null;
        };
        message: string;
    }>;
    getPayments(page?: number, limit?: number, salesRepresentativeId?: string, search?: string): Promise<{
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
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
}
