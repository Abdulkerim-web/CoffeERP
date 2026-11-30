import { PaginationDto } from '../../common/dto/pagination.dto';
import { ProcessingService } from './processing.service';
export declare class ProcessingController {
    private readonly svc;
    constructor(svc: ProcessingService);
    findAll(q: PaginationDto): Promise<{
        success: boolean;
        data: ({
            inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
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
            } & {
                type: string;
                id: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                notes: string | null;
                originId: string;
                moisturePercent: number | null;
                receivingRecordId: string | null;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                totalWeightKg: number;
                availableWeightKg: number;
                reservedWeightKg: number;
                pricePerKg: number | null;
                harvestYear: number | null;
                processingMethod: import(".prisma/client").$Enums.ProcessingMethod | null;
                isReserveStock: boolean;
                reserveAllocatedKg: number;
                custodyStatus: import(".prisma/client").$Enums.RoastedCustodyStatus | null;
                productForm: string | null;
                packageCount: number | null;
                warehouseId: string;
                processingOutputLotId: string | null;
                packageSizeId: string | null;
                packagingMaterialId: string | null;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            inventoryLotId: string;
            batchNo: string;
            yieldPercent: number | null;
            startedAt: Date;
            completedAt: Date | null;
            method: import(".prisma/client").$Enums.ProcessingMethod;
            inputWeightKg: number;
            outputWeightKg: number | null;
            dryingDays: number | null;
            finalMoisture: number | null;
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
    stats(): Promise<{
        success: boolean;
        data: {
            total: number;
            inProgress: number;
            completed: number;
        };
        message: string;
    }>;
    create(body: any): Promise<{
        success: boolean;
        data: {
            inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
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
            } & {
                type: string;
                id: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                notes: string | null;
                originId: string;
                moisturePercent: number | null;
                receivingRecordId: string | null;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                totalWeightKg: number;
                availableWeightKg: number;
                reservedWeightKg: number;
                pricePerKg: number | null;
                harvestYear: number | null;
                processingMethod: import(".prisma/client").$Enums.ProcessingMethod | null;
                isReserveStock: boolean;
                reserveAllocatedKg: number;
                custodyStatus: import(".prisma/client").$Enums.RoastedCustodyStatus | null;
                productForm: string | null;
                packageCount: number | null;
                warehouseId: string;
                processingOutputLotId: string | null;
                packageSizeId: string | null;
                packagingMaterialId: string | null;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            inventoryLotId: string;
            batchNo: string;
            yieldPercent: number | null;
            startedAt: Date;
            completedAt: Date | null;
            method: import(".prisma/client").$Enums.ProcessingMethod;
            inputWeightKg: number;
            outputWeightKg: number | null;
            dryingDays: number | null;
            finalMoisture: number | null;
        };
        message: string;
    }>;
    complete(id: string, body: any): Promise<{
        success: boolean;
        data: {
            success: boolean;
            batch: {
                inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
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
                } & {
                    type: string;
                    id: string;
                    createdAt: Date;
                    updatedAt: Date;
                    isActive: boolean;
                    notes: string | null;
                    originId: string;
                    moisturePercent: number | null;
                    receivingRecordId: string | null;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    lotNo: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                    totalWeightKg: number;
                    availableWeightKg: number;
                    reservedWeightKg: number;
                    pricePerKg: number | null;
                    harvestYear: number | null;
                    processingMethod: import(".prisma/client").$Enums.ProcessingMethod | null;
                    isReserveStock: boolean;
                    reserveAllocatedKg: number;
                    custodyStatus: import(".prisma/client").$Enums.RoastedCustodyStatus | null;
                    productForm: string | null;
                    packageCount: number | null;
                    warehouseId: string;
                    processingOutputLotId: string | null;
                    packageSizeId: string | null;
                    packagingMaterialId: string | null;
                };
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                inventoryLotId: string;
                batchNo: string;
                yieldPercent: number | null;
                startedAt: Date;
                completedAt: Date | null;
                method: import(".prisma/client").$Enums.ProcessingMethod;
                inputWeightKg: number;
                outputWeightKg: number | null;
                dryingDays: number | null;
                finalMoisture: number | null;
            };
            yieldPercent: number;
            outputLot: {
                id: string;
                lotNo: string;
                weightKg: number;
                type: string;
            };
            inputLot: {
                lotNo: string;
                quantityUsed: number;
            };
            isAbnormalLoss: boolean;
            expectedYield: number;
            message: string;
        };
        message: string;
    }>;
    updateStatus(id: string, body: any): Promise<{
        success: boolean;
        data: {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            inventoryLotId: string;
            batchNo: string;
            yieldPercent: number | null;
            startedAt: Date;
            completedAt: Date | null;
            method: import(".prisma/client").$Enums.ProcessingMethod;
            inputWeightKg: number;
            outputWeightKg: number | null;
            dryingDays: number | null;
            finalMoisture: number | null;
        };
        message: string;
    }>;
}
