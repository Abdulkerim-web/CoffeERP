import type { Response } from 'express';
import { UserStatus } from '@prisma/client';
import { SalesRepresentativesService } from './sales-representatives.service';
import { CreateSalesRepDto, UpdateSalesRepDto, UpdateSalesRepStatusDto, CorrectCustomerAttributionDto } from './dto/sales-representatives.dto';
export declare class SalesRepresentativesController {
    private readonly salesRepsService;
    constructor(salesRepsService: SalesRepresentativesService);
    verifyCode(repCode: string): Promise<{
        success: boolean;
        data: {
            id: string;
            repCode: string;
            fullName: string;
            status: "ACTIVE";
        };
        message: string;
    }>;
    create(dto: CreateSalesRepDto, userId: string, file?: Express.Multer.File): Promise<{
        success: boolean;
        data: {
            id: any;
            repCode: any;
            fullName: any;
            phone: any;
            additionalContact: any;
            address: any;
            notes: any;
            username: any;
            accountStatus: any;
            hasIdDocument: boolean;
            idDocumentName: any;
            idDocumentMime: any;
            status: any;
            registeredAt: any;
            createdAt: any;
            updatedAt: any;
        };
        message: string;
    }>;
    findAll(page?: number, limit?: number, search?: string, status?: UserStatus, sortBy?: string, order?: 'asc' | 'desc'): Promise<{
        success: boolean;
        data: {
            customerCount: number;
            totalAttributedSales: number;
            totalPaymentsCollected: number;
            commissionEarned: number;
            commissionPaid: number;
            outstandingCommission: number;
            id: any;
            repCode: any;
            fullName: any;
            phone: any;
            additionalContact: any;
            address: any;
            notes: any;
            username: any;
            accountStatus: any;
            hasIdDocument: boolean;
            idDocumentName: any;
            idDocumentMime: any;
            status: any;
            registeredAt: any;
            createdAt: any;
            updatedAt: any;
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
    findOne(id: string): Promise<{
        success: boolean;
        data: {
            created_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            performance: {
                totalCustomersReferred: number;
                activeCustomers: number;
                inactiveCustomers: number;
                customersWithPurchases: number;
                totalOrders: number;
                totalAttributedSales: number;
                totalPaymentsCollected: number;
                totalCommissionEarned: number;
                commissionPaid: number;
                outstandingCommission: number;
            };
            customerPortfolio: {
                id: string;
                customerId: string;
                name: string;
                businessType: string | null;
                phone: string;
                city: string | null;
                isActive: boolean;
                registrationDate: Date;
                orderCount: number;
                totalSales: number;
                totalPaymentsCollected: number;
                lastOrderNo: string | null;
                lastActivityDate: Date;
            }[];
            monthlyTrends: {
                month: string;
                customersAcquired: number;
                attributedRevenue: number;
                paymentsCollected: number;
                commissionEarned: number;
            }[];
            paymentHistory: {
                totalAmount: number;
                allocations: {
                    allocatedAmount: number;
                    sales_commission: {
                        id: string;
                        commissionNo: string;
                    };
                    id: string;
                    createdAt: Date;
                    salesCommissionId: string;
                    commissionPaymentId: string;
                }[];
                recorded_by: {
                    id: string;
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
            id: any;
            repCode: any;
            fullName: any;
            phone: any;
            additionalContact: any;
            address: any;
            notes: any;
            username: any;
            accountStatus: any;
            hasIdDocument: boolean;
            idDocumentName: any;
            idDocumentMime: any;
            status: any;
            registeredAt: any;
            createdAt: any;
            updatedAt: any;
        };
        message: string;
    }>;
    update(id: string, dto: UpdateSalesRepDto, userId: string): Promise<{
        success: boolean;
        data: {
            id: any;
            repCode: any;
            fullName: any;
            phone: any;
            additionalContact: any;
            address: any;
            notes: any;
            username: any;
            accountStatus: any;
            hasIdDocument: boolean;
            idDocumentName: any;
            idDocumentMime: any;
            status: any;
            registeredAt: any;
            createdAt: any;
            updatedAt: any;
        };
        message: string;
    }>;
    updateStatus(id: string, dto: UpdateSalesRepStatusDto, userId: string): Promise<{
        success: boolean;
        data: {
            id: any;
            repCode: any;
            fullName: any;
            phone: any;
            additionalContact: any;
            address: any;
            notes: any;
            username: any;
            accountStatus: any;
            hasIdDocument: boolean;
            idDocumentName: any;
            idDocumentMime: any;
            status: any;
            registeredAt: any;
            createdAt: any;
            updatedAt: any;
        };
        message: string;
    }>;
    uploadIdDocument(id: string, file: Express.Multer.File, userId: string): Promise<{
        success: boolean;
        data: {
            id: any;
            repCode: any;
            fullName: any;
            phone: any;
            additionalContact: any;
            address: any;
            notes: any;
            username: any;
            accountStatus: any;
            hasIdDocument: boolean;
            idDocumentName: any;
            idDocumentMime: any;
            status: any;
            registeredAt: any;
            createdAt: any;
            updatedAt: any;
        };
        message: string;
    }>;
    getIdDocument(id: string, download: string, res: Response): Promise<void>;
    correctAttribution(customerId: string, dto: CorrectCustomerAttributionDto, userId: string): Promise<{
        success: boolean;
        data: {
            sales_representative: {
                id: string;
                status: import(".prisma/client").$Enums.UserStatus;
                repCode: string;
                fullName: string;
            } | null;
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
}
