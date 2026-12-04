import { PortalService } from './portal.service';
import { PortalLoginDto } from './dto/portal-login.dto';
import { PortalChangePasswordDto } from './dto/portal-change-password.dto';
import { PortalCreateOrderDto } from './dto/portal-create-order.dto';
import { PortalSubmitFeedbackDto } from './dto/portal-submit-feedback.dto';
export declare class PortalController {
    private readonly portalService;
    constructor(portalService: PortalService);
    login(req: any, dto: PortalLoginDto): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            name: string;
            email: string;
            role: import(".prisma/client").$Enums.UserRole;
            status: "ACTIVE";
            customerId: string | null;
            customerName: string;
        };
    }>;
    logout(req: any, refreshToken: string): Promise<void>;
    refresh(refreshToken: string): Promise<{
        accessToken: string;
    }>;
    getProfile(req: any): Promise<{
        id: string;
        email: string;
        name: string;
        phone: string | null;
        role: import(".prisma/client").$Enums.UserRole;
        status: import(".prisma/client").$Enums.UserStatus;
        lastLoginAt: Date | null;
        createdAt: Date;
        portal_customer_id: string | null;
        portal_customer: {
            id: string;
            email: string | null;
            name: string;
            phone: string;
            customerId: string;
            businessType: string | null;
            address: string | null;
            city: string | null;
            creditLimit: number;
            paymentTermsDays: number;
            creditStatus: string;
            customer_branches: {
                id: string;
                phone: string | null;
                address: string;
                contactPerson: string | null;
                isMain: boolean;
                branchName: string;
            }[];
        } | null;
    }>;
    changePassword(req: any, dto: PortalChangePasswordDto): Promise<void>;
    getCatalog(): Promise<{
        id: string;
        name: string;
        displayName: string;
        region: string;
        description: string | null;
        portal_price_lists: ({
            id: string;
            productCategory: string;
            roastLevel: null;
            productForm: null;
            packagingTier: null;
            pricePerKg: number;
            available: boolean;
            fulfillmentMode?: undefined;
            urgentEligibleMaxKg?: undefined;
        } | {
            id: string;
            productCategory: string;
            roastLevel: string | null;
            productForm: string | null;
            packagingTier: string | null;
            pricePerKg: number;
            available: boolean;
            fulfillmentMode: string;
            urgentEligibleMaxKg: number;
        })[];
    }[]>;
    getOrders(req: any): Promise<{
        currency: string;
        id: string;
        status: import(".prisma/client").$Enums.OrderStatus;
        createdAt: Date;
        updatedAt: Date;
        packing_jobs: {
            id: string;
            status: string;
            totalWeightKg: number;
            jobNo: string;
        }[];
        roasting_jobs: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        }[];
        order_feedback: {
            id: string;
            submittedAt: Date;
            rating: number;
            comment: string | null;
        } | null;
        paymentTerms: string | null;
        orderNo: string;
        totalAmount: number;
        deliveryDate: Date | null;
        priority: string;
        order_line_items: {
            id: string;
            originId: string;
            coffee_origins: {
                name: string;
                portalDisplayName: string | null;
            };
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            quantity: number;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
            unitPrice: number;
            lineTotal: number;
        }[];
        subtotal: number;
        taxAmount: number;
        deliveryAddress: string | null;
        fulfillmentType: string;
        isUrgent: boolean;
        requiresProduction: boolean;
        delivery_records: {
            status: import(".prisma/client").$Enums.DeliveryStatus;
            scheduledDate: Date | null;
            deliveredAt: Date | null;
        } | null;
    }[]>;
    getOrder(req: any, id: string): Promise<{
        packing_jobs: {
            id: string;
            status: string;
            totalWeightKg: number;
            jobNo: string;
            actualQuantity: number | null;
        }[];
        roasting_jobs: {
            id: string;
            status: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            jobNo: string;
            targetWeightKg: number;
        }[];
        customer_receivables: {
            id: string;
            status: import(".prisma/client").$Enums.PaymentStatus;
            totalAmount: number;
            invoiceNo: string;
            paidAmount: number;
            balance: number;
            dueDate: Date;
        } | null;
        order_feedback: {
            id: string;
            customerId: string;
            submittedAt: Date;
            rating: number;
            orderId: string;
            comment: string | null;
        } | null;
        payment_submissions: {
            id: string;
            status: import(".prisma/client").$Enums.PaymentSubmissionStatus;
            createdAt: Date;
            updatedAt: Date;
            customerId: string;
            notes: string | null;
            reviewedAt: Date | null;
            reviewedById: string | null;
            reviewNotes: string | null;
            rejectionReason: string | null;
            orderId: string;
            paymentMethod: string;
            paymentTransactionId: string | null;
            receivableId: string | null;
            paymentDate: Date;
            bankAccountId: string | null;
            submissionNo: string;
            submittedAmount: number;
            bankReference: string | null;
            receiptUrl: string;
            receiptName: string | null;
            postedAt: Date | null;
            postedById: string | null;
        }[];
        order_line_items: ({
            coffee_origins: {
                name: string;
                portalDisplayName: string | null;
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
        delivery_records: ({
            users_delivery_records_driverIdTousers: {
                id: string;
                name: string;
                phone: string | null;
            } | null;
        } & {
            id: string;
            status: import(".prisma/client").$Enums.DeliveryStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            verifiedAt: Date | null;
            orderId: string;
            deliveryAddress: string | null;
            handoverStatus: import(".prisma/client").$Enums.HandoverStatus | null;
            deliveryNo: string;
            driverId: string | null;
            verifiedById: string | null;
            vehicleNo: string | null;
            scheduledDate: Date | null;
            pickedUpAt: Date | null;
            deliveredAt: Date | null;
            failedAt: Date | null;
            failureReason: string | null;
            recipientName: string | null;
            podPhotoUrl: string | null;
            fulfillmentId: string | null;
            declaredWeightKg: number | null;
            driverReceivedWeightKg: number | null;
            handoverConfirmedAt: Date | null;
            handoverNotes: string | null;
            handoverPhotoUrl: string | null;
            podSignatureData: string | null;
            podDocumentUrl: string | null;
            podNotes: string | null;
            deliveredQtyKg: number | null;
            podSubmittedAt: Date | null;
            customerAcceptanceStatus: import(".prisma/client").$Enums.CustomerAcceptanceStatus | null;
            customerAcceptedAt: Date | null;
            customerAcceptedById: string | null;
            customerAcceptedQtyKg: number | null;
            customerAcceptanceNotes: string | null;
            customerProblemCategory: string | null;
            customerProblemDetails: string | null;
            customerProblemPhotoUrl: string | null;
        }) | null;
        fulfillment: {
            id: string;
            status: import(".prisma/client").$Enums.FulfillmentStatus;
            approvedAt: Date | null;
            netWeightKg: number | null;
            fulfillmentNo: string;
            pathType: import(".prisma/client").$Enums.FulfillmentPathType;
            orderedQtyKg: number;
            bagCount: number | null;
            preparedAt: Date | null;
        } | null;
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
    }>;
    createOrder(req: any, dto: PortalCreateOrderDto): Promise<{
        order_line_items: {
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
        }[];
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
    }>;
    submitFeedback(req: any, orderId: string, dto: PortalSubmitFeedbackDto): Promise<{
        id: string;
        customerId: string;
        submittedAt: Date;
        rating: number;
        orderId: string;
        comment: string | null;
    }>;
    getInvoices(req: any): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.PaymentStatus;
        orders: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            createdAt: Date;
            orderNo: string;
        };
        totalAmount: number;
        invoiceNo: string;
        paidAmount: number;
        balance: number;
        dueDate: Date;
        orderId: string;
        invoiceDate: Date;
    }[]>;
}
