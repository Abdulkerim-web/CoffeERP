import { PaymentStatus, SupplierPaymentStatus } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class PaymentsController {
    private readonly paymentsService;
    constructor(paymentsService: PaymentsService);
    getDashboard(): Promise<{
        success: boolean;
        data: {
            commercial: {
                totalSalesVolume: number;
                deliveredRevenue: number;
                netDeliveredRevenue: number;
                totalVatCollected: number;
            };
            receivables: {
                totalInvoiced: number;
                totalCollected: number;
                outstanding: number;
                overdueCount: number;
                overdueAmount: number;
            };
            payables: {
                totalObligations: number;
                totalPaid: number;
                outstanding: number;
                overdueCount: number;
                overdueAmount: number;
            };
            treasury: {
                totalCashBalance: number;
                accounts: {
                    id: string;
                    accountName: string;
                    bankName: string;
                    accountNumber: string;
                    currency: string;
                    balance: number;
                }[];
            };
            expenses: {
                totalApproved: number;
                totalPaid: number;
                pendingCount: number;
                byCategory: {
                    category: string;
                    totalAmount: number;
                    paidAmount: number;
                    count: number;
                }[];
            };
            inventoryValuation: {
                totalValueETB: number;
                greenValueETB: number;
                roastedValueETB: number;
                totalGreenKg: number;
                totalRoastedKg: number;
                byOrigin: {
                    origin: string;
                    weightKg: number;
                    valueETB: number;
                }[];
            };
            revenueByCustomer: {
                customerName: string;
                invoiced: number;
                collected: number;
                balance: number;
            }[];
            recentCustomerPayments: ({
                customers: {
                    name: string;
                };
                bank_accounts: {
                    bankName: string;
                    accountName: string;
                } | null;
            } & {
                id: string;
                createdAt: Date;
                customerId: string;
                notes: string | null;
                reference: string | null;
                amount: number;
                receivableId: string;
                paymentDate: Date;
                paymentNo: string;
                method: string;
                bankAccountId: string | null;
                recordedById: string;
            })[];
            recentSupplierPayments: ({
                suppliers: {
                    name: string;
                };
                bank_accounts: {
                    bankName: string;
                    accountName: string;
                } | null;
            } & {
                id: string;
                status: import(".prisma/client").$Enums.SupplierPaymentStatus;
                createdAt: Date;
                notes: string | null;
                supplierId: string;
                reference: string | null;
                amount: number;
                paymentDate: Date;
                paymentNo: string;
                method: string;
                bankAccountId: string | null;
                recordedById: string;
                payableId: string;
                bankTxRef: string | null;
                notificationStatus: import(".prisma/client").$Enums.NotificationDeliveryStatus;
                notificationSentAt: Date | null;
                notificationError: string | null;
                supplierConfirmedAt: Date | null;
                supplierDisputedAt: Date | null;
                supplierNotes: string | null;
                disputeReason: string | null;
            })[];
        };
        message: string;
    }>;
    findAll(query: PaginationDto & {
        customerId?: string;
        status?: PaymentStatus;
    }): Promise<{
        success: boolean;
        data: ({
            payment_transactions: ({
                users: {
                    id: string;
                    name: string;
                };
                bank_accounts: {
                    id: string;
                    bankName: string;
                    accountName: string;
                } | null;
            } & {
                id: string;
                createdAt: Date;
                customerId: string;
                notes: string | null;
                reference: string | null;
                amount: number;
                receivableId: string;
                paymentDate: Date;
                paymentNo: string;
                method: string;
                bankAccountId: string | null;
                recordedById: string;
            })[];
            orders: {
                id: string;
                orderNo: string;
                totalAmount: number;
                deliveryDate: Date | null;
                subtotal: number;
                taxAmount: number;
            };
            customers: {
                id: string;
                name: string;
                phone: string;
                customerId: string;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.PaymentStatus;
            createdAt: Date;
            updatedAt: Date;
            customerId: string;
            totalAmount: number;
            invoiceNo: string;
            paidAmount: number;
            balance: number;
            dueDate: Date;
            orderId: string;
            invoiceDate: Date;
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
    aging(): Promise<{
        success: boolean;
        data: {
            buckets: {
                current: number;
                days30: number;
                days60: number;
                days90: number;
                over90: number;
            };
            receivables: ({
                customers: {
                    id: string;
                    name: string;
                    phone: string;
                    customerId: string;
                };
            } & {
                id: string;
                status: import(".prisma/client").$Enums.PaymentStatus;
                createdAt: Date;
                updatedAt: Date;
                customerId: string;
                totalAmount: number;
                invoiceNo: string;
                paidAmount: number;
                balance: number;
                dueDate: Date;
                orderId: string;
                invoiceDate: Date;
            })[];
            totalOutstanding: number;
        };
        message: string;
    }>;
    record(receivableId: string, body: {
        amount: number;
        method: string;
        reference?: string;
        bankAccountId?: string;
    }, userId: string): Promise<{
        success: boolean;
        data: {
            users: {
                id: string;
                name: string;
            };
            customers: {
                id: string;
                name: string;
            };
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
            } | null;
        } & {
            id: string;
            createdAt: Date;
            customerId: string;
            notes: string | null;
            reference: string | null;
            amount: number;
            receivableId: string;
            paymentDate: Date;
            paymentNo: string;
            method: string;
            bankAccountId: string | null;
            recordedById: string;
        };
        message: string;
    }>;
    payablesSummary(): Promise<{
        success: boolean;
        data: {
            totalObligations: number;
            totalPaid: number;
            totalOutstanding: number;
            overdueCount: number;
            overdueAmount: number;
            totalCount: number;
        };
        message: string;
    }>;
    payablesAging(): Promise<{
        success: boolean;
        data: {
            buckets: {
                current: number;
                days30: number;
                days60: number;
                days90: number;
                over90: number;
            };
            payables: ({
                suppliers: {
                    id: string;
                    name: string;
                    supplierId: string;
                };
            } & {
                currency: string;
                id: string;
                status: import(".prisma/client").$Enums.PaymentStatus;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                supplierId: string;
                agreedPricePerKg: number;
                totalAmount: number;
                purchaseOrderId: string | null;
                receivingRecordId: string | null;
                acceptedQuantityKg: number;
                payableNo: string;
                invoiceNo: string | null;
                paidAmount: number;
                balance: number;
                dueDate: Date;
            })[];
            totalOutstanding: number;
        };
        message: string;
    }>;
    findAllPayables(query: PaginationDto & {
        supplierId?: string;
        status?: PaymentStatus;
    }): Promise<{
        success: boolean;
        data: ({
            supplier_payments: ({
                users: {
                    id: string;
                    name: string;
                };
                bank_accounts: {
                    id: string;
                    bankName: string;
                    accountName: string;
                } | null;
            } & {
                id: string;
                status: import(".prisma/client").$Enums.SupplierPaymentStatus;
                createdAt: Date;
                notes: string | null;
                supplierId: string;
                reference: string | null;
                amount: number;
                paymentDate: Date;
                paymentNo: string;
                method: string;
                bankAccountId: string | null;
                recordedById: string;
                payableId: string;
                bankTxRef: string | null;
                notificationStatus: import(".prisma/client").$Enums.NotificationDeliveryStatus;
                notificationSentAt: Date | null;
                notificationError: string | null;
                supplierConfirmedAt: Date | null;
                supplierDisputedAt: Date | null;
                supplierNotes: string | null;
                disputeReason: string | null;
            })[];
            purchase_orders: {
                id: string;
                orderNo: string;
                agreedPricePerKg: number;
            } | null;
            receiving_records: {
                id: string;
                grnNo: string;
                receivedDate: Date;
                acceptedWeightKg: number | null;
            } | null;
            suppliers: {
                id: string;
                name: string;
                phone: string;
                supplierId: string;
            };
        } & {
            currency: string;
            id: string;
            status: import(".prisma/client").$Enums.PaymentStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string;
            agreedPricePerKg: number;
            totalAmount: number;
            purchaseOrderId: string | null;
            receivingRecordId: string | null;
            acceptedQuantityKg: number;
            payableNo: string;
            invoiceNo: string | null;
            paidAmount: number;
            balance: number;
            dueDate: Date;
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
    findPayableById(id: string): Promise<{
        success: boolean;
        data: {
            supplier_payments: ({
                users: {
                    id: string;
                    email: string;
                    name: string;
                };
                bank_accounts: {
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
                } | null;
            } & {
                id: string;
                status: import(".prisma/client").$Enums.SupplierPaymentStatus;
                createdAt: Date;
                notes: string | null;
                supplierId: string;
                reference: string | null;
                amount: number;
                paymentDate: Date;
                paymentNo: string;
                method: string;
                bankAccountId: string | null;
                recordedById: string;
                payableId: string;
                bankTxRef: string | null;
                notificationStatus: import(".prisma/client").$Enums.NotificationDeliveryStatus;
                notificationSentAt: Date | null;
                notificationError: string | null;
                supplierConfirmedAt: Date | null;
                supplierDisputedAt: Date | null;
                supplierNotes: string | null;
                disputeReason: string | null;
            })[];
            purchase_orders: {
                currency: string;
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                supplierId: string;
                quantityKg: number;
                orderNo: string;
                purchaseRequestId: string | null;
                agreedPricePerKg: number;
                totalAmount: number;
                deliveryDate: Date | null;
                sentAt: Date | null;
            } | null;
            receiving_records: ({
                quality_inspections: {
                    id: string;
                    createdAt: Date;
                    updatedAt: Date;
                    result: string;
                    notes: string | null;
                    originId: string;
                    moisturePercent: number;
                    receivingRecordId: string;
                    inspectionNo: string;
                    inspectorId: string;
                    inspectedAt: Date;
                    sampleWeightG: number;
                    primaryDefects: number;
                    secondaryDefects: number;
                    colorRating: number;
                    smellRating: number;
                    foreignMatter: boolean;
                    overallScore: number | null;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    acceptedQuantityKg: number | null;
                    rejectedQuantityKg: number | null;
                    rejectionReasons: string | null;
                    inspectionDuration: number | null;
                } | null;
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                supplierId: string;
                originId: string | null;
                rejectionReason: string | null;
                grnNo: string;
                purchaseOrderId: string | null;
                receivedDate: Date;
                numberOfBags: number;
                grossWeightKg: number;
                tare: number;
                moisturePercent: number;
                netWeightKg: number;
                acceptedWeightKg: number | null;
                truckNo: string | null;
                driverName: string | null;
                confirmedAt: Date | null;
                rejectedAt: Date | null;
            }) | null;
            suppliers: {
                id: string;
                email: string | null;
                name: string;
                phone: string;
                createdAt: Date;
                updatedAt: Date;
                businessType: string | null;
                address: string | null;
                tinNumber: string | null;
                contactPerson: string | null;
                isActive: boolean;
                notes: string | null;
                userId: string | null;
                region: string | null;
                taxId: string | null;
                bankName: string | null;
                bankAccountNo: string | null;
                registrationNo: string | null;
                origins: string[];
                supplierId: string;
                rating: number;
                performanceScore: number;
                onTimeDeliveryPct: number;
                qualityPassPct: number;
                lastDeliveryDate: Date | null;
                totalDeliveries: number;
                verificationStatus: string;
                verifiedAt: Date | null;
                avgBeanQuality: number;
                avgService: number;
                avgTimeliness: number;
                totalEvaluations: number;
            };
        } & {
            currency: string;
            id: string;
            status: import(".prisma/client").$Enums.PaymentStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string;
            agreedPricePerKg: number;
            totalAmount: number;
            purchaseOrderId: string | null;
            receivingRecordId: string | null;
            acceptedQuantityKg: number;
            payableNo: string;
            invoiceNo: string | null;
            paidAmount: number;
            balance: number;
            dueDate: Date;
        };
        message: string;
    }>;
    recordSupplierPayment(payableId: string, body: {
        amount: number;
        method: string;
        reference?: string;
        bankAccountId?: string;
        notes?: string;
        paymentDate?: string;
    }, userId: string): Promise<{
        success: boolean;
        data: {
            users: {
                id: string;
                name: string;
            };
            supplier_payables: {
                id: string;
                purchase_orders: {
                    orderNo: string;
                } | null;
                payableNo: string;
            };
            suppliers: {
                id: string;
                email: string | null;
                name: string;
                supplierId: string;
            };
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
            } | null;
        } & {
            id: string;
            status: import(".prisma/client").$Enums.SupplierPaymentStatus;
            createdAt: Date;
            notes: string | null;
            supplierId: string;
            reference: string | null;
            amount: number;
            paymentDate: Date;
            paymentNo: string;
            method: string;
            bankAccountId: string | null;
            recordedById: string;
            payableId: string;
            bankTxRef: string | null;
            notificationStatus: import(".prisma/client").$Enums.NotificationDeliveryStatus;
            notificationSentAt: Date | null;
            notificationError: string | null;
            supplierConfirmedAt: Date | null;
            supplierDisputedAt: Date | null;
            supplierNotes: string | null;
            disputeReason: string | null;
        };
        message: string;
    }>;
    getSupplierPayments(page?: number, limit?: number, supplierId?: string, status?: SupplierPaymentStatus): Promise<{
        success: boolean;
        data: ({
            users: {
                id: string;
                name: string;
            };
            supplier_payables: {
                id: string;
                status: import(".prisma/client").$Enums.PaymentStatus;
                purchase_orders: {
                    id: string;
                    orderNo: string;
                } | null;
                totalAmount: number;
                payableNo: string;
                balance: number;
            };
            suppliers: {
                id: string;
                email: string | null;
                name: string;
                supplierId: string;
            };
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
            } | null;
        } & {
            id: string;
            status: import(".prisma/client").$Enums.SupplierPaymentStatus;
            createdAt: Date;
            notes: string | null;
            supplierId: string;
            reference: string | null;
            amount: number;
            paymentDate: Date;
            paymentNo: string;
            method: string;
            bankAccountId: string | null;
            recordedById: string;
            payableId: string;
            bankTxRef: string | null;
            notificationStatus: import(".prisma/client").$Enums.NotificationDeliveryStatus;
            notificationSentAt: Date | null;
            notificationError: string | null;
            supplierConfirmedAt: Date | null;
            supplierDisputedAt: Date | null;
            supplierNotes: string | null;
            disputeReason: string | null;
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
    resendSupplierPaymentNotification(id: string): Promise<{
        success: boolean;
        data: {
            users: {
                id: string;
                name: string;
            };
            supplier_payables: {
                id: string;
                purchase_orders: {
                    orderNo: string;
                } | null;
                payableNo: string;
            };
            suppliers: {
                id: string;
                email: string | null;
                name: string;
                supplierId: string;
            };
            bank_accounts: {
                id: string;
                bankName: string;
                accountName: string;
            } | null;
        } & {
            id: string;
            status: import(".prisma/client").$Enums.SupplierPaymentStatus;
            createdAt: Date;
            notes: string | null;
            supplierId: string;
            reference: string | null;
            amount: number;
            paymentDate: Date;
            paymentNo: string;
            method: string;
            bankAccountId: string | null;
            recordedById: string;
            payableId: string;
            bankTxRef: string | null;
            notificationStatus: import(".prisma/client").$Enums.NotificationDeliveryStatus;
            notificationSentAt: Date | null;
            notificationError: string | null;
            supplierConfirmedAt: Date | null;
            supplierDisputedAt: Date | null;
            supplierNotes: string | null;
            disputeReason: string | null;
        };
        message: string;
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        data: {
            payment_transactions: ({
                users: {
                    id: string;
                    email: string;
                    name: string;
                };
                bank_accounts: {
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
                } | null;
            } & {
                id: string;
                createdAt: Date;
                customerId: string;
                notes: string | null;
                reference: string | null;
                amount: number;
                receivableId: string;
                paymentDate: Date;
                paymentNo: string;
                method: string;
                bankAccountId: string | null;
                recordedById: string;
            })[];
            orders: {
                order_line_items: ({
                    coffee_origins: {
                        description: string | null;
                        id: string;
                        name: string;
                        createdAt: Date;
                        updatedAt: Date;
                        isActive: boolean;
                        region: string;
                        code: string;
                        isPortalVisible: boolean;
                        portalDisplayName: string | null;
                        isPreferredReserve: boolean;
                        reserveTargetKg: number;
                    };
                    package_sizes: {
                        id: string;
                        name: string;
                        createdAt: Date;
                        isActive: boolean;
                        weightKg: number;
                        sortOrder: number;
                    };
                } & {
                    id: string;
                    createdAt: Date;
                    originId: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel;
                    productForm: string | null;
                    packageSizeId: string;
                    packagingMaterialId: string | null;
                    quantity: number;
                    orderId: string;
                    weightKg: number;
                    reservedFromStockKg: number;
                    productionRequiredKg: number;
                    producedQtyKg: number;
                    unitPrice: number;
                    lineTotal: number;
                })[];
            } & {
                currency: string;
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                createdAt: Date;
                updatedAt: Date;
                customerId: string;
                notes: string | null;
                createdById: string;
                approvedById: string | null;
                approvedAt: Date | null;
                rejectionReason: string | null;
                paymentTerms: string | null;
                orderNo: string;
                totalAmount: number;
                deliveryDate: Date | null;
                confirmedAt: Date | null;
                rejectedAt: Date | null;
                priority: string;
                branchId: string | null;
                confirmedById: string | null;
                rejectedById: string | null;
                subtotal: number;
                taxAmount: number;
                deliveryAddress: string | null;
                customerInstructions: string | null;
                cancellationReason: string | null;
                cancelledAt: Date | null;
                fulfillmentType: string;
                isUrgent: boolean;
                requiresProduction: boolean;
            };
            customers: {
                id: string;
                email: string | null;
                name: string;
                phone: string;
                createdAt: Date;
                updatedAt: Date;
                customerId: string;
                businessType: string | null;
                address: string | null;
                city: string | null;
                tinNumber: string | null;
                creditLimit: number;
                paymentTermsDays: number;
                contactPerson: string | null;
                creditStatus: string;
                isActive: boolean;
                portalIsActive: boolean;
                salesRepresentativeId: string | null;
                notes: string | null;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.PaymentStatus;
            createdAt: Date;
            updatedAt: Date;
            customerId: string;
            totalAmount: number;
            invoiceNo: string;
            paidAmount: number;
            balance: number;
            dueDate: Date;
            orderId: string;
            invoiceDate: Date;
        };
        message: string;
    }>;
}
