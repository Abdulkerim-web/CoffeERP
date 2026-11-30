import { PaginationDto } from '../../common/dto/pagination.dto';
import { InventoryService } from './inventory.service';
export declare class InventoryController {
    private readonly svc;
    constructor(svc: InventoryService);
    findAll(q: PaginationDto & {
        type?: string;
        originId?: string;
        roastLevel?: string;
        warehouseId?: string;
    }): Promise<{
        success: boolean;
        data: ({
            receiving_records: {
                id: string;
                status: string;
                quality_inspections: {
                    result: string;
                    inspectionNo: string;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                } | null;
                purchase_orders: {
                    id: string;
                    orderNo: string;
                    agreedPricePerKg: number;
                } | null;
                suppliers: {
                    id: string;
                    name: string;
                };
                grnNo: string;
                receivedDate: Date;
                confirmedAt: Date | null;
            } | null;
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
            warehouses: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                address: string | null;
                isActive: boolean;
                code: string;
                capacity: string | null;
            };
            roasting_batch_output: {
                id: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                batchNo: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
                yieldPercent: number | null;
            } | null;
            grinding_output: {
                id: string;
                yieldPercent: number | null;
                jobNo: string;
                grindSize: string | null;
                actualInputKg: number | null;
                actualOutputKg: number | null;
            } | null;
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
    getSummary(): Promise<{
        success: boolean;
        data: {
            totalGreenKg: number;
            totalRoastedKg: number;
            totalGroundKg: number;
            totalReservedKg: number;
            totalValuationETB: number;
            warehouseCount: number;
            totalLots: number;
            holdingLotsCount: number;
            lowStockAlerts: number;
            lots: ({
                receiving_records: {
                    id: string;
                    status: string;
                    quality_inspections: {
                        result: string;
                        inspectionNo: string;
                        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    } | null;
                    purchase_orders: {
                        id: string;
                        orderNo: string;
                        agreedPricePerKg: number;
                    } | null;
                    suppliers: {
                        id: string;
                        name: string;
                    };
                    grnNo: string;
                    receivedDate: Date;
                    confirmedAt: Date | null;
                } | null;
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
                warehouses: {
                    type: string;
                    id: string;
                    name: string;
                    createdAt: Date;
                    updatedAt: Date;
                    address: string | null;
                    isActive: boolean;
                    code: string;
                    capacity: string | null;
                };
                roasting_batch_output: {
                    id: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel;
                    batchNo: string;
                    yieldPercent: number | null;
                } | null;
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
            })[];
            holdingLots: ({
                receiving_records: {
                    id: string;
                    status: string;
                    quality_inspections: {
                        result: string;
                        inspectionNo: string;
                        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    } | null;
                    purchase_orders: {
                        id: string;
                        orderNo: string;
                        agreedPricePerKg: number;
                    } | null;
                    suppliers: {
                        id: string;
                        name: string;
                    };
                    grnNo: string;
                    receivedDate: Date;
                    confirmedAt: Date | null;
                } | null;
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
                warehouses: {
                    type: string;
                    id: string;
                    name: string;
                    createdAt: Date;
                    updatedAt: Date;
                    address: string | null;
                    isActive: boolean;
                    code: string;
                    capacity: string | null;
                };
                roasting_batch_output: {
                    id: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel;
                    batchNo: string;
                    yieldPercent: number | null;
                } | null;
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
            })[];
            lowStock: ({
                receiving_records: {
                    id: string;
                    status: string;
                    quality_inspections: {
                        result: string;
                        inspectionNo: string;
                        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    } | null;
                    purchase_orders: {
                        id: string;
                        orderNo: string;
                        agreedPricePerKg: number;
                    } | null;
                    suppliers: {
                        id: string;
                        name: string;
                    };
                    grnNo: string;
                    receivedDate: Date;
                    confirmedAt: Date | null;
                } | null;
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
                warehouses: {
                    type: string;
                    id: string;
                    name: string;
                    createdAt: Date;
                    updatedAt: Date;
                    address: string | null;
                    isActive: boolean;
                    code: string;
                    capacity: string | null;
                };
                roasting_batch_output: {
                    id: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel;
                    batchNo: string;
                    yieldPercent: number | null;
                } | null;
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
            })[];
        };
        message: string;
    }>;
    getWarehouses(): Promise<{
        success: boolean;
        data: {
            type: string;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            address: string | null;
            isActive: boolean;
            code: string;
            capacity: string | null;
        }[];
        message: string;
    }>;
    getOrigins(): Promise<{
        success: boolean;
        data: {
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
        }[];
        message: string;
    }>;
    getReserveStockStatus(): Promise<{
        success: boolean;
        data: {
            summary: {
                totalTargets: number;
                criticalCount: number;
                lowCount: number;
                warningCount: number;
                healthyCount: number;
                overallHealthScore: number;
                systemStatus: string;
            };
            targets: {
                targetId: string;
                origin: string;
                originId: string;
                roastLevel: string;
                targetKg: number;
                currentStock: number;
                shortfall: number;
                expectedYieldPct: number;
                expectedGreenInputKg: number;
                surplusRatio: number;
                status: "CRITICAL" | "LOW" | "WARNING" | "OK" | "HEALTHY" | "SURPLUS";
                priority: "HIGH" | "MEDIUM" | "LOW" | "URGENT" | "NONE";
                healthScore: number;
                lotCount: number;
                lots: {
                    lotNo: string;
                    type: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                    productForm: string | null;
                    available: number;
                    ageInDays: number;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                }[];
                needsReplenishment: boolean;
                recommendedAction: string;
            }[];
            customTargetsCount: number;
            timestamp: Date;
        };
        message: string;
    }>;
    getReplenishmentRecommendations(): Promise<{
        success: boolean;
        data: {
            message: string;
            recommendations: never[];
            healthyTargets: number;
            summary?: undefined;
            generatedAt?: undefined;
        } | {
            summary: {
                totalRecommendations: number;
                urgentCount: number;
                fulfillableCount: number;
                blockedCount: number;
            };
            recommendations: {
                origin: string;
                roastLevel: string;
                priority: "HIGH" | "MEDIUM" | "LOW" | "URGENT" | "NONE";
                currentStock: number;
                targetStock: number;
                shortfall: number;
                greenCoffeeNeeded: number;
                greenCoffeeAvailable: number;
                canFulfill: boolean;
                expectedYield: string;
                estimatedDaysToDepletion: number;
                urgency: string;
                allocatedLots: any[];
                action: string;
                suggestedBatchSize: string;
            }[];
            generatedAt: Date;
            message?: undefined;
            healthyTargets?: undefined;
        };
        message: string;
    }>;
    getReserveTargets(): Promise<{
        success: boolean;
        data: ({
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
            description: string | null;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            targetKg: number;
        })[];
        message: string;
    }>;
    createReserveTarget(body: {
        originId: string;
        roastLevel: string;
        targetKg: number;
        description?: string;
    }): Promise<{
        success: boolean;
        data: {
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
            description: string | null;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            targetKg: number;
        };
        message: string;
    }>;
    updateReserveTarget(id: string, body: {
        targetKg: number;
        description?: string;
    }): Promise<{
        success: boolean;
        data: {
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
            description: string | null;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            targetKg: number;
        };
        message: string;
    }>;
    allocateInventory(body: {
        originId: string;
        roastLevel: string;
        quantityKg: number;
    }): Promise<{
        success: boolean;
        data: {
            requested: number;
            allocated: number;
            shortfall: number;
            fullyAllocated: boolean;
            allocations: any[];
        };
        message: string;
    }>;
    create(body: any): Promise<{
        success: boolean;
        data: {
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
            warehouses: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                address: string | null;
                isActive: boolean;
                code: string;
                capacity: string | null;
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
        message: string;
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        data: {
            receiving_records: ({
                purchase_orders: {
                    id: string;
                    orderNo: string;
                } | null;
                suppliers: {
                    id: string;
                    name: string;
                    supplierId: string;
                };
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
            inventory_ledger: {
                type: string;
                id: string;
                createdAt: Date;
                notes: string | null;
                quantity: number;
                balanceAfter: number;
                reference: string | null;
                lotId: string;
            }[];
            warehouses: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                address: string | null;
                isActive: boolean;
                code: string;
                capacity: string | null;
            };
            roasting_batch_output: ({
                roasting_jobs: {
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
                    id: string;
                    status: string;
                    createdAt: Date;
                    updatedAt: Date;
                    notes: string | null;
                    originId: string;
                    reserveTargetKg: number;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel;
                    lotId: string;
                    machineId: string | null;
                    jobNo: string;
                    scheduledAt: Date | null;
                    orderId: string | null;
                    greenHandoverId: string | null;
                    assignedRoasterId: string | null;
                    targetWeightKg: number;
                    customerTargetKg: number;
                    customerProducedKg: number;
                    reserveProducedKg: number;
                };
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                batchNo: string;
                roastingJobId: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
                yieldPercent: number | null;
                temperature: number | null;
                durationMinutes: number | null;
                startedAt: Date;
                completedAt: Date | null;
                outputLotId: string | null;
            }) | null;
            grinding_output: ({
                users: {
                    id: string;
                    email: string;
                    name: string;
                } | null;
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
                machines: {
                    type: string;
                    id: string;
                    name: string;
                    status: import(".prisma/client").$Enums.MachineStatus;
                    createdAt: Date;
                    updatedAt: Date;
                    notes: string | null;
                    capacity: string | null;
                    machineId: string;
                    brand: string | null;
                    model: string | null;
                    serialNumber: string | null;
                    purchaseDate: Date | null;
                    location: string | null;
                } | null;
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                machineId: string | null;
                yieldPercent: number | null;
                startedAt: Date | null;
                completedAt: Date | null;
                outputLotId: string | null;
                jobNo: string;
                grindSize: string | null;
                assignedOperatorId: string | null;
                plannedInputKg: number;
                actualInputKg: number | null;
                actualOutputKg: number | null;
                lossKg: number | null;
                lossPercent: number | null;
                scheduledAt: Date | null;
            }) | null;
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
        message: string;
    }>;
    adjust(id: string, body: {
        adjustment: number;
        reason: string;
    }): Promise<{
        success: boolean;
        data: {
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
        message: string;
    }>;
}
