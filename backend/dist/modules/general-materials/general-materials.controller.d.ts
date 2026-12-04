import { MaterialCategory, MaterialPurchaseStatus } from '@prisma/client';
import { GeneralMaterialsService } from './general-materials.service';
export declare class GeneralMaterialsController {
    private readonly svc;
    constructor(svc: GeneralMaterialsService);
    getSummary(): Promise<{
        success: boolean;
        data: {
            totalItems: number;
            lowStockCount: number;
            totalValuation: number;
            pendingApprovals: number;
            approvedPurchases: number;
            byCategory: {
                category: string;
                itemCount: number;
                totalValuation: number;
                lowStockCount: number;
            }[];
        };
        message: string;
    }>;
    findAll(category?: MaterialCategory, search?: string, lowStockOnly?: string): Promise<{
        success: boolean;
        data: {
            quantityReceived: number;
            quantityAvailable: number;
            quantityConsumed: number;
            reorderThreshold: number;
            averageUnitCost: number;
            inventoryValue: number;
            isLowStock: boolean;
            packing_material: {
                id: string;
                name: string;
            } | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            category: import(".prisma/client").$Enums.MaterialCategory;
            sku: string;
            unitOfMeasure: string;
            storageLocation: string | null;
            packingMaterialId: string | null;
        }[];
        message: string;
    }>;
    createMaterial(body: {
        name: string;
        category: MaterialCategory;
        unitOfMeasure: string;
        reorderThreshold?: number;
        storageLocation?: string;
        packingMaterialId?: string;
    }, userId: string): Promise<{
        success: boolean;
        data: {
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            category: import(".prisma/client").$Enums.MaterialCategory;
            sku: string;
            unitOfMeasure: string;
            quantityReceived: import("@prisma/client/runtime/library").Decimal;
            quantityAvailable: import("@prisma/client/runtime/library").Decimal;
            quantityConsumed: import("@prisma/client/runtime/library").Decimal;
            reorderThreshold: import("@prisma/client/runtime/library").Decimal;
            averageUnitCost: import("@prisma/client/runtime/library").Decimal;
            storageLocation: string | null;
            packingMaterialId: string | null;
        };
        message: string;
    }>;
    findPurchases(page?: number, limit?: number, status?: MaterialPurchaseStatus, search?: string): Promise<{
        success: boolean;
        data: {
            quantity: number;
            unitCost: number;
            totalCost: number;
            supplier: {
                id: string;
                name: string;
                supplierId: string;
            } | null;
            bank_account: {
                id: string;
                bankName: string;
                accountName: string;
            } | null;
            material: {
                id: string;
                name: string;
                category: import(".prisma/client").$Enums.MaterialCategory;
                sku: string;
                unitOfMeasure: string;
            };
            submitted_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
            approved_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            id: string;
            status: import(".prisma/client").$Enums.MaterialPurchaseStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            invoiceNo: string | null;
            purchaseDate: Date;
            materialId: string;
            paymentMethod: string | null;
            bankAccountId: string | null;
            unitOfMeasure: string;
            submittedById: string;
            paymentStatus: string;
            purchaseNo: string;
            supplierName: string | null;
            documentPath: string | null;
            documentName: string | null;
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
    createPurchase(body: any, userId: string, file?: Express.Multer.File): Promise<{
        success: boolean;
        data: {
            supplier: {
                id: string;
                name: string;
                supplierId: string;
            } | null;
            material: {
                id: string;
                name: string;
                category: import(".prisma/client").$Enums.MaterialCategory;
                sku: string;
                unitOfMeasure: string;
            };
            submitted_by: {
                id: string;
                email: string;
                name: string;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.MaterialPurchaseStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            quantity: import("@prisma/client/runtime/library").Decimal;
            invoiceNo: string | null;
            purchaseDate: Date;
            unitCost: import("@prisma/client/runtime/library").Decimal;
            materialId: string;
            paymentMethod: string | null;
            bankAccountId: string | null;
            unitOfMeasure: string;
            submittedById: string;
            paymentStatus: string;
            purchaseNo: string;
            supplierName: string | null;
            totalCost: import("@prisma/client/runtime/library").Decimal;
            documentPath: string | null;
            documentName: string | null;
        };
        message: string;
    }>;
    approvePurchase(id: string, managerId: string): Promise<{
        success: boolean;
        data: ({
            material: {
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                category: import(".prisma/client").$Enums.MaterialCategory;
                sku: string;
                unitOfMeasure: string;
                quantityReceived: import("@prisma/client/runtime/library").Decimal;
                quantityAvailable: import("@prisma/client/runtime/library").Decimal;
                quantityConsumed: import("@prisma/client/runtime/library").Decimal;
                reorderThreshold: import("@prisma/client/runtime/library").Decimal;
                averageUnitCost: import("@prisma/client/runtime/library").Decimal;
                storageLocation: string | null;
                packingMaterialId: string | null;
            };
            submitted_by: {
                id: string;
                name: string;
            };
            approved_by: {
                id: string;
                name: string;
            } | null;
        } & {
            id: string;
            status: import(".prisma/client").$Enums.MaterialPurchaseStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            quantity: import("@prisma/client/runtime/library").Decimal;
            invoiceNo: string | null;
            purchaseDate: Date;
            unitCost: import("@prisma/client/runtime/library").Decimal;
            materialId: string;
            paymentMethod: string | null;
            bankAccountId: string | null;
            unitOfMeasure: string;
            submittedById: string;
            paymentStatus: string;
            purchaseNo: string;
            supplierName: string | null;
            totalCost: import("@prisma/client/runtime/library").Decimal;
            documentPath: string | null;
            documentName: string | null;
        }) | null;
        message: string;
    }>;
    rejectPurchase(id: string, reason: string, managerId: string): Promise<{
        success: boolean;
        data: {
            id: string;
            status: import(".prisma/client").$Enums.MaterialPurchaseStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            quantity: import("@prisma/client/runtime/library").Decimal;
            invoiceNo: string | null;
            purchaseDate: Date;
            unitCost: import("@prisma/client/runtime/library").Decimal;
            materialId: string;
            paymentMethod: string | null;
            bankAccountId: string | null;
            unitOfMeasure: string;
            submittedById: string;
            paymentStatus: string;
            purchaseNo: string;
            supplierName: string | null;
            totalCost: import("@prisma/client/runtime/library").Decimal;
            documentPath: string | null;
            documentName: string | null;
        };
        message: string;
    }>;
    returnPurchase(id: string, reason: string, managerId: string): Promise<{
        success: boolean;
        data: {
            id: string;
            status: import(".prisma/client").$Enums.MaterialPurchaseStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string | null;
            approvedById: string | null;
            approvedAt: Date | null;
            rejectionReason: string | null;
            quantity: import("@prisma/client/runtime/library").Decimal;
            invoiceNo: string | null;
            purchaseDate: Date;
            unitCost: import("@prisma/client/runtime/library").Decimal;
            materialId: string;
            paymentMethod: string | null;
            bankAccountId: string | null;
            unitOfMeasure: string;
            submittedById: string;
            paymentStatus: string;
            purchaseNo: string;
            supplierName: string | null;
            totalCost: import("@prisma/client/runtime/library").Decimal;
            documentPath: string | null;
            documentName: string | null;
        };
        message: string;
    }>;
    consume(id: string, body: {
        quantity: number;
        reference?: string;
        notes?: string;
    }, userId: string): Promise<{
        success: boolean;
        data: {
            type: string;
            id: string;
            createdAt: Date;
            notes: string | null;
            quantity: import("@prisma/client/runtime/library").Decimal;
            balanceAfter: import("@prisma/client/runtime/library").Decimal;
            reference: string | null;
            unitCost: import("@prisma/client/runtime/library").Decimal | null;
            materialId: string;
            recordedById: string;
            packingJobId: string | null;
            movementNo: string;
        };
        message: string;
    }>;
    getMovements(page?: number, limit?: number, materialId?: string): Promise<{
        success: boolean;
        data: {
            quantity: number;
            balanceAfter: number;
            unitCost: number | null;
            recorded_by: {
                id: string;
                name: string;
            };
            material: {
                id: string;
                name: string;
                category: import(".prisma/client").$Enums.MaterialCategory;
                sku: string;
                unitOfMeasure: string;
            };
            type: string;
            id: string;
            createdAt: Date;
            notes: string | null;
            reference: string | null;
            materialId: string;
            recordedById: string;
            packingJobId: string | null;
            movementNo: string;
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
}
