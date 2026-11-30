import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class CustomersController {
    private readonly customersService;
    constructor(customersService: CustomersService);
    create(dto: CreateCustomerDto): Promise<{
        success: boolean;
        data: {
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
        message: string;
    }>;
    findAll(query: PaginationDto): Promise<{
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
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    update(id: string, dto: UpdateCustomerDto): Promise<{
        success: boolean;
        data: {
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
        message: string;
    }>;
    addBranch(id: string, body: {
        branchName: string;
        address: string;
        phone?: string;
        contactPerson?: string;
        isMain?: boolean;
    }): Promise<{
        success: boolean;
        data: {
            id: string;
            phone: string | null;
            createdAt: Date;
            customerId: string;
            address: string;
            contactPerson: string | null;
            isActive: boolean;
            isMain: boolean;
            branchName: string;
        };
        message: string;
    }>;
    assignRep(id: string, userId: string): Promise<{
        success: boolean;
        data: {
            id: string;
            customerId: string;
            isActive: boolean;
            userId: string;
            assignedAt: Date;
        };
        message: string;
    }>;
    getReceivables(id: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    getCustomerOrders(id: string): Promise<{
        success: boolean;
        data: ({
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
        })[];
        message: string;
    }>;
}
