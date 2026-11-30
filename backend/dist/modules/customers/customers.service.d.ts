import { PrismaService } from '../../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class CustomersService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(dto: CreateCustomerDto): Promise<{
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
    }>;
    findAll(query: PaginationDto & {
        businessType?: string;
        creditStatus?: string;
    }): Promise<{
        success: boolean;
        data: ({
            sales_representative: {
                id: string;
                status: import(".prisma/client").$Enums.UserStatus;
                repCode: string;
                fullName: string;
            } | null;
            _count: {
                orders: number;
            };
            customer_branches: {
                id: string;
                phone: string | null;
                createdAt: Date;
                customerId: string;
                address: string;
                contactPerson: string | null;
                isActive: boolean;
                isMain: boolean;
                branchName: string;
            }[];
        } & {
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
    findOne(id: string): Promise<{
        customer_sales_reps: ({
            users: {
                email: string;
                name: string;
            };
        } & {
            id: string;
            customerId: string;
            isActive: boolean;
            userId: string;
            assignedAt: Date;
        })[];
        sales_representative: {
            id: string;
            status: import(".prisma/client").$Enums.UserStatus;
            repCode: string;
            fullName: string;
        } | null;
        customer_branches: {
            id: string;
            phone: string | null;
            createdAt: Date;
            customerId: string;
            address: string;
            contactPerson: string | null;
            isActive: boolean;
            isMain: boolean;
            branchName: string;
        }[];
        customer_receivables: {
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
        }[];
        orders: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            createdAt: Date;
            orderNo: string;
            totalAmount: number;
            deliveryDate: Date | null;
        }[];
        attribution_audits: ({
            previous_sales_rep: {
                repCode: string;
                fullName: string;
            } | null;
            new_sales_rep: {
                repCode: string;
                fullName: string;
            } | null;
            corrected_by: {
                email: string;
                name: string;
            };
        } & {
            id: string;
            customerId: string;
            reason: string;
            correctedAt: Date;
            previousSalesRepId: string | null;
            newSalesRepId: string | null;
            correctedById: string;
        })[];
    } & {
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
    }>;
    update(id: string, dto: UpdateCustomerDto): Promise<{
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
    }>;
    addBranch(customerId: string, branch: {
        branchName: string;
        address: string;
        phone?: string;
        contactPerson?: string;
        isMain?: boolean;
    }): Promise<{
        id: string;
        phone: string | null;
        createdAt: Date;
        customerId: string;
        address: string;
        contactPerson: string | null;
        isActive: boolean;
        isMain: boolean;
        branchName: string;
    }>;
    assignSalesRep(customerId: string, userId: string): Promise<{
        id: string;
        customerId: string;
        isActive: boolean;
        userId: string;
        assignedAt: Date;
    }>;
    getReceivables(customerId: string): Promise<{
        receivables: ({
            orders: {
                orderNo: string;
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
        totalBalance: number;
        overdueCount: number;
        overdueAmount: number;
    }>;
    getCustomerOrders(customerId: string): Promise<({
        order_line_items: ({
            coffee_origins: {
                id: string;
                name: string;
                code: string;
            };
            package_sizes: {
                id: string;
                name: string;
                weightKg: number;
            };
            packing_materials: {
                id: string;
                name: string;
            } | null;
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
        users_orders_createdByIdTousers: {
            id: string;
            email: string;
            name: string;
        };
        users_orders_approvedByIdTousers: {
            id: string;
            email: string;
            name: string;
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
    })[]>;
}
