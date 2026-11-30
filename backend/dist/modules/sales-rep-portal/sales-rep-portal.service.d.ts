import { PrismaService } from '../../prisma/prisma.service';
import { CommissionStatus } from '@prisma/client';
import { SalesCommissionsService } from '../sales-commissions/sales-commissions.service';
export declare class SalesRepPortalService {
    private readonly prisma;
    private readonly commissionsService;
    constructor(prisma: PrismaService, commissionsService: SalesCommissionsService);
    private resolveRep;
    private getPeriodBounds;
    getDashboard(userId: string, period?: string): Promise<{
        representative: {
            id: string;
            repCode: string;
            fullName: string;
            status: import(".prisma/client").$Enums.UserStatus;
        };
        period: string;
        commissionRatePercent: number;
        kpis: {
            myCustomersCount: number;
            activeCustomersCount: number;
            totalSalesAllTime: number;
            periodSales: number;
            previousPeriodSales: number;
            periodChangePercent: number;
            totalPaymentsCollected: number;
            totalCommissionEarned: number;
            commissionPaid: number;
            outstandingCommission: number;
        };
        monthlyTrends: {
            month: string;
            orderValue: number;
            paymentsCollected: number;
            commissionEarned: number;
            customersAcquired: number;
        }[];
        recentOrders: {
            id: string;
            orderNo: string;
            customerName: string;
            totalAmount: number;
            status: import(".prisma/client").$Enums.OrderStatus;
            createdAt: Date;
        }[];
        recentCommissions: {
            id: string;
            commissionNo: string;
            customerName: string;
            paymentNo: string;
            commissionAmount: number;
            outstandingAmount: number;
            status: import(".prisma/client").$Enums.CommissionStatus;
            paymentDate: Date;
        }[];
    }>;
    getMyCustomers(userId: string, query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: 'ACTIVE' | 'INACTIVE';
        sortBy?: string;
        order?: 'asc' | 'desc';
    }): Promise<{
        success: boolean;
        data: {
            id: string;
            customerId: string;
            name: string;
            businessType: string | null;
            phone: string;
            email: string | null;
            city: string | null;
            contactPerson: string | null;
            isActive: boolean;
            registrationDate: Date;
            orderCount: number;
            totalSales: number;
            totalPaid: number;
            mostRecentOrderDate: Date;
            mostRecentOrderNo: string | null;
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
    getMyCustomerDetail(userId: string, customerId: string): Promise<{
        id: string;
        customerId: string;
        name: string;
        businessType: string | null;
        contactPerson: string | null;
        phone: string;
        email: string | null;
        city: string | null;
        address: string | null;
        isActive: boolean;
        registrationDate: Date;
        summary: {
            totalOrders: number;
            totalSales: number;
            totalPaid: number;
            outstandingReceivable: number;
        };
        orders: {
            id: string;
            orderNo: string;
            orderDate: Date;
            status: import(".prisma/client").$Enums.OrderStatus;
            totalAmount: number;
            invoiceNo: string | null;
            paymentStatus: string;
            paidAmount: number;
            outstandingAmount: number;
        }[];
    }>;
    getMySales(userId: string, query: {
        page?: number;
        limit?: number;
        customerId?: string;
        fromDate?: string;
        toDate?: string;
    }): Promise<{
        summary: {
            ordersPlacedCount: number;
            ordersPlacedValue: number;
            approvedOrdersCount: number;
            approvedOrdersValue: number;
            fulfilledOrdersCount: number;
            fulfilledOrdersValue: number;
            actualPaymentsCollected: number;
        };
        salesByCustomer: {
            customerId: string;
            customerCode: string;
            customerName: string;
            ordersCount: number;
            orderValue: number;
        }[];
        orders: {
            success: boolean;
            data: {
                id: string;
                orderNo: string;
                orderDate: Date;
                status: import(".prisma/client").$Enums.OrderStatus;
                totalAmount: number;
                customer: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                invoiceNo: string | null;
                paymentStatus: string;
                paidAmount: number;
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
        };
    }>;
    getMyEarnings(userId: string, query: {
        page?: number;
        limit?: number;
        status?: CommissionStatus;
        fromDate?: string;
        toDate?: string;
    }): Promise<{
        summary: {
            commissionRatePercent: number;
            totalCommissionEarned: number;
            totalCommissionPaid: number;
            outstandingCommission: number;
            currentPeriodCommission: number;
        };
        ledger: {
            success: boolean;
            data: {
                paymentAmount: number;
                commissionRate: number;
                commissionAmount: number;
                paidAmount: number;
                outstandingAmount: number;
                allocations: {
                    allocatedAmount: number;
                    commission_payment: {
                        id: string;
                        paymentMethod: string;
                        paymentDate: Date;
                        settlementNo: string;
                    };
                    id: string;
                    createdAt: Date;
                    salesCommissionId: string;
                    commissionPaymentId: string;
                }[];
                customer: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                payment_transaction: {
                    id: string;
                    reference: string | null;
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
        };
        settlements: {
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
    }>;
    getProfile(userId: string): Promise<{
        id: string;
        repCode: string;
        fullName: string;
        phone: string;
        additionalContact: string | null;
        address: string | null;
        status: import(".prisma/client").$Enums.UserStatus;
        registeredAt: Date;
        hasIdDocument: boolean;
        idDocumentName: string | null;
        assignedCustomersCount: number;
        commissionRatePercent: number;
        username: string;
        account: {
            id: string;
            employeeId: string;
            email: string;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            lastLoginAt: Date | null;
        } | null;
    }>;
    changeUsername(userId: string, newUsernameRaw: string): Promise<{
        username: string;
    }>;
    changePassword(userId: string, currentPassword: string, newPassword: string, confirmPassword: string): Promise<{
        changed: boolean;
    }>;
    updateProfile(userId: string, dto: {
        phone?: string;
        additionalContact?: string;
        address?: string;
    }): Promise<{
        id: string;
        repCode: string;
        fullName: string;
        phone: string;
        additionalContact: string | null;
        address: string | null;
        status: import(".prisma/client").$Enums.UserStatus;
        registeredAt: Date;
        hasIdDocument: boolean;
        idDocumentName: string | null;
        assignedCustomersCount: number;
        commissionRatePercent: number;
        username: string;
        account: {
            id: string;
            employeeId: string;
            email: string;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            lastLoginAt: Date | null;
        } | null;
    }>;
    getIdDocumentFile(userId: string): Promise<{
        fullPath: string;
        fileName: string;
        mimeType: string;
    }>;
}
