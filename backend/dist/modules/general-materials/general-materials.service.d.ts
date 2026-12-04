import { PrismaService } from '../../prisma/prisma.service';
import { MaterialCategory, MaterialPurchaseStatus, Prisma } from '@prisma/client';
export declare const MATERIAL_UPLOAD_DIR: string;
export declare class GeneralMaterialsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getMaterialsSummary(): Promise<{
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
    }>;
    findAllMaterials(query: {
        category?: MaterialCategory;
        search?: string;
        lowStockOnly?: string;
    }): Promise<{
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
    }[]>;
    createMaterial(dto: {
        name: string;
        category: MaterialCategory;
        unitOfMeasure: string;
        reorderThreshold?: number;
        storageLocation?: string;
        packingMaterialId?: string;
    }, userId: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        category: import(".prisma/client").$Enums.MaterialCategory;
        sku: string;
        unitOfMeasure: string;
        quantityReceived: Prisma.Decimal;
        quantityAvailable: Prisma.Decimal;
        quantityConsumed: Prisma.Decimal;
        reorderThreshold: Prisma.Decimal;
        averageUnitCost: Prisma.Decimal;
        storageLocation: string | null;
        packingMaterialId: string | null;
    }>;
    createPurchase(dto: {
        materialId: string;
        supplierId?: string;
        supplierName?: string;
        quantity: number;
        unitCost: number;
        purchaseDate?: string;
        invoiceNo?: string;
        paymentStatus?: string;
        paymentMethod?: string;
        bankAccountId?: string;
        notes?: string;
    }, submittedById: string, file?: Express.Multer.File): Promise<{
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
        quantity: Prisma.Decimal;
        invoiceNo: string | null;
        purchaseDate: Date;
        unitCost: Prisma.Decimal;
        materialId: string;
        paymentMethod: string | null;
        bankAccountId: string | null;
        unitOfMeasure: string;
        submittedById: string;
        paymentStatus: string;
        purchaseNo: string;
        supplierName: string | null;
        totalCost: Prisma.Decimal;
        documentPath: string | null;
        documentName: string | null;
    }>;
    findAllPurchases(query: {
        page?: number;
        limit?: number;
        status?: MaterialPurchaseStatus;
        search?: string;
    }): Promise<{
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
    approvePurchase(id: string, managerId: string): Promise<({
        material: {
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            category: import(".prisma/client").$Enums.MaterialCategory;
            sku: string;
            unitOfMeasure: string;
            quantityReceived: Prisma.Decimal;
            quantityAvailable: Prisma.Decimal;
            quantityConsumed: Prisma.Decimal;
            reorderThreshold: Prisma.Decimal;
            averageUnitCost: Prisma.Decimal;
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
        quantity: Prisma.Decimal;
        invoiceNo: string | null;
        purchaseDate: Date;
        unitCost: Prisma.Decimal;
        materialId: string;
        paymentMethod: string | null;
        bankAccountId: string | null;
        unitOfMeasure: string;
        submittedById: string;
        paymentStatus: string;
        purchaseNo: string;
        supplierName: string | null;
        totalCost: Prisma.Decimal;
        documentPath: string | null;
        documentName: string | null;
    }) | null>;
    rejectOrReturnPurchase(id: string, managerId: string, status: 'REJECTED' | 'RETURNED', reason: string): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.MaterialPurchaseStatus;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        supplierId: string | null;
        approvedById: string | null;
        approvedAt: Date | null;
        rejectionReason: string | null;
        quantity: Prisma.Decimal;
        invoiceNo: string | null;
        purchaseDate: Date;
        unitCost: Prisma.Decimal;
        materialId: string;
        paymentMethod: string | null;
        bankAccountId: string | null;
        unitOfMeasure: string;
        submittedById: string;
        paymentStatus: string;
        purchaseNo: string;
        supplierName: string | null;
        totalCost: Prisma.Decimal;
        documentPath: string | null;
        documentName: string | null;
    }>;
    consumeMaterial(materialId: string, quantity: number, userId: string, reference?: string, notes?: string, packingJobId?: string): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        notes: string | null;
        quantity: Prisma.Decimal;
        balanceAfter: Prisma.Decimal;
        reference: string | null;
        unitCost: Prisma.Decimal | null;
        materialId: string;
        recordedById: string;
        packingJobId: string | null;
        movementNo: string;
    }>;
    getMovements(query: {
        page?: number;
        limit?: number;
        materialId?: string;
    }): Promise<{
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
