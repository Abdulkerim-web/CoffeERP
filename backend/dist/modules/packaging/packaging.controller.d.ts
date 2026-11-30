import { RoastLevel } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { PackagingService } from './packaging.service';
import { CreatePackagingJobDto } from './dto/create-packaging-job.dto';
import { CompletePackagingJobDto } from './dto/complete-packaging-job.dto';
import { ReplenishMaterialDto } from './dto/replenish-material.dto';
export declare class PackagingController {
    private readonly svc;
    constructor(svc: PackagingService);
    stats(): Promise<{
        success: boolean;
        data: {
            totalJobs: number;
            pendingJobs: number;
            inProgressJobs: number;
            completedJobs: number;
            cancelledJobs: number;
            totalCoffeePackagedKg: number;
            totalCoffeeConsumedKg: number;
            totalPackagesProduced: number;
            wholeBeanPackagesProduced: number;
            groundPackagesProduced: number;
            totalDamagedPackages: number;
            totalCoffeeLossKg: number;
            avgYieldPercent: number;
            avgLossPercent: number;
            materials: {
                id: string;
                name: string;
                unit: string;
                stockQty: number;
                reorderLevel: number;
                unitCost: number;
                isLowStock: boolean;
            }[];
            finishedGoodsStock: {
                activeLots: number;
                availableKg: number;
                totalKg: number;
                totalPackages: number;
            };
        };
        message: string;
    }>;
    sizes(): Promise<{
        success: boolean;
        data: {
            id: string;
            name: string;
            createdAt: Date;
            isActive: boolean;
            weightKg: number;
            sortOrder: number;
        }[];
        message: string;
    }>;
    materials(): Promise<{
        success: boolean;
        data: {
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            unit: string;
            stockQty: number;
            reorderLevel: number;
            unitCost: number;
        }[];
        message: string;
    }>;
    replenishMaterial(id: string, dto: ReplenishMaterialDto): Promise<{
        success: boolean;
        data: {
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            unit: string;
            stockQty: number;
            reorderLevel: number;
            unitCost: number;
        };
        message: string;
    }>;
    getEligibleLots(productForm: 'WHOLE_BEAN' | 'GROUND', originId?: string, roastLevel?: RoastLevel): Promise<{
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
            } | null;
            grinding_output: {
                id: string;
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
        message: string;
    }>;
    findAll(query: PaginationDto & {
        status?: string;
        productForm?: string;
        originId?: string;
        roastLevel?: RoastLevel;
    }): Promise<{
        success: boolean;
        data: ({
            orders: {
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                customers: {
                    name: string;
                };
                orderNo: string;
                priority: string;
                isUrgent: boolean;
            } | null;
            users: {
                id: string;
                email: string;
                name: string;
            };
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
            } | null;
            package_sizes: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
                weightKg: number;
                sortOrder: number;
            };
            packing_materials: {
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                unit: string;
                stockQty: number;
                reorderLevel: number;
                unitCost: number;
            } | null;
            packing_job_lots: ({
                inventory_lots: {
                    type: string;
                    id: string;
                    lotNo: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                    availableWeightKg: number;
                    warehouses: {
                        name: string;
                    };
                };
            } & {
                id: string;
                createdAt: Date;
                inventoryLotId: string;
                sequence: number;
                allocatedKg: number;
                consumedKg: number | null;
                packingJobId: string;
            })[];
            output_lot: {
                id: string;
                lotNo: string;
                totalWeightKg: number;
                availableWeightKg: number;
                warehouses: {
                    name: string;
                };
            } | null;
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            originId: string | null;
            roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
            totalWeightKg: number;
            productForm: string;
            packageSizeId: string;
            quantity: number;
            yieldPercent: number | null;
            startedAt: Date | null;
            completedAt: Date | null;
            outputLotId: string | null;
            jobNo: string;
            lossPercent: number | null;
            orderId: string | null;
            roastingBatchId: string | null;
            storekeeperById: string;
            materialId: string | null;
            plannedQuantity: number;
            actualQuantity: number | null;
            damagedPackages: number | null;
            actualCoffeeConsumedKg: number | null;
            actualPackagedWeightKg: number | null;
            coffeeLossKg: number | null;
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
            users: {
                id: string;
                email: string;
                name: string;
            };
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
            } | null;
            package_sizes: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
                weightKg: number;
                sortOrder: number;
            };
            packing_materials: {
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                unit: string;
                stockQty: number;
                reorderLevel: number;
                unitCost: number;
            } | null;
            packing_job_lots: ({
                inventory_lots: {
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
                    roasting_batch_output: ({
                        roasting_jobs: {
                            roasting_job_lots: ({
                                inventory_lots: {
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
                                createdAt: Date;
                                quantityKg: number;
                                inventoryLotId: string;
                                roastingJobId: string;
                                sequence: number;
                            })[];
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
                        grinding_job_lots: ({
                            inventory_lots: {
                                roasting_batch_output: ({
                                    roasting_jobs: {
                                        roasting_job_lots: ({
                                            inventory_lots: {
                                                receiving_records: ({
                                                    purchase_orders: any | null;
                                                    suppliers: any;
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
                                            createdAt: Date;
                                            quantityKg: number;
                                            inventoryLotId: string;
                                            roastingJobId: string;
                                            sequence: number;
                                        })[];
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
                            createdAt: Date;
                            inventoryLotId: string;
                            sequence: number;
                            grindingJobId: string;
                            allocatedKg: number;
                            consumedKg: number | null;
                        })[];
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
            } & {
                id: string;
                createdAt: Date;
                inventoryLotId: string;
                sequence: number;
                allocatedKg: number;
                consumedKg: number | null;
                packingJobId: string;
            })[];
            output_lot: ({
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
                package_sizes: {
                    id: string;
                    name: string;
                    createdAt: Date;
                    isActive: boolean;
                    weightKg: number;
                    sortOrder: number;
                } | null;
                packing_materials: {
                    id: string;
                    name: string;
                    createdAt: Date;
                    updatedAt: Date;
                    isActive: boolean;
                    unit: string;
                    stockQty: number;
                    reorderLevel: number;
                    unitCost: number;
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
            }) | null;
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            originId: string | null;
            roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
            totalWeightKg: number;
            productForm: string;
            packageSizeId: string;
            quantity: number;
            yieldPercent: number | null;
            startedAt: Date | null;
            completedAt: Date | null;
            outputLotId: string | null;
            jobNo: string;
            lossPercent: number | null;
            orderId: string | null;
            roastingBatchId: string | null;
            storekeeperById: string;
            materialId: string | null;
            plannedQuantity: number;
            actualQuantity: number | null;
            damagedPackages: number | null;
            actualCoffeeConsumedKg: number | null;
            actualPackagedWeightKg: number | null;
            coffeeLossKg: number | null;
        };
        message: string;
    }>;
    getTraceability(id: string): Promise<{
        success: boolean;
        data: {
            packagingJob: {
                id: any;
                jobNo: any;
                status: any;
                productForm: any;
                origin: any;
                roastLevel: any;
                packageSize: any;
                packagingMaterial: any;
                plannedQuantity: any;
                actualQuantity: any;
                damagedPackages: any;
                actualCoffeeConsumedKg: any;
                actualPackagedWeightKg: any;
                coffeeLossKg: any;
                yieldPercent: any;
                lossPercent: any;
                completedAt: any;
            };
            finishedGoodsLot: {
                id: any;
                lotNo: any;
                type: any;
                productForm: any;
                packageCount: any;
                totalWeightKg: any;
                availableWeightKg: any;
                warehouse: any;
            } | null;
            sourceLotsTraceability: any;
        };
        message: string;
    }>;
    create(dto: CreatePackagingJobDto, userId: string): Promise<{
        success: boolean;
        data: {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            originId: string | null;
            roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
            totalWeightKg: number;
            productForm: string;
            packageSizeId: string;
            quantity: number;
            yieldPercent: number | null;
            startedAt: Date | null;
            completedAt: Date | null;
            outputLotId: string | null;
            jobNo: string;
            lossPercent: number | null;
            orderId: string | null;
            roastingBatchId: string | null;
            storekeeperById: string;
            materialId: string | null;
            plannedQuantity: number;
            actualQuantity: number | null;
            damagedPackages: number | null;
            actualCoffeeConsumedKg: number | null;
            actualPackagedWeightKg: number | null;
            coffeeLossKg: number | null;
        };
        message: string;
    }>;
    assignLots(id: string, lots: {
        lotId: string;
        quantityKg: number;
    }[]): Promise<{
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
            } | null;
            package_sizes: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
                weightKg: number;
                sortOrder: number;
            };
            packing_materials: {
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                unit: string;
                stockQty: number;
                reorderLevel: number;
                unitCost: number;
            } | null;
            packing_job_lots: ({
                inventory_lots: {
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
                createdAt: Date;
                inventoryLotId: string;
                sequence: number;
                allocatedKg: number;
                consumedKg: number | null;
                packingJobId: string;
            })[];
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            originId: string | null;
            roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
            totalWeightKg: number;
            productForm: string;
            packageSizeId: string;
            quantity: number;
            yieldPercent: number | null;
            startedAt: Date | null;
            completedAt: Date | null;
            outputLotId: string | null;
            jobNo: string;
            lossPercent: number | null;
            orderId: string | null;
            roastingBatchId: string | null;
            storekeeperById: string;
            materialId: string | null;
            plannedQuantity: number;
            actualQuantity: number | null;
            damagedPackages: number | null;
            actualCoffeeConsumedKg: number | null;
            actualPackagedWeightKg: number | null;
            coffeeLossKg: number | null;
        }) | null;
        message: string;
    }>;
    startJob(id: string, notes?: string): Promise<{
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
            } | null;
            package_sizes: {
                id: string;
                name: string;
                createdAt: Date;
                isActive: boolean;
                weightKg: number;
                sortOrder: number;
            };
            packing_materials: {
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                unit: string;
                stockQty: number;
                reorderLevel: number;
                unitCost: number;
            } | null;
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            originId: string | null;
            roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
            totalWeightKg: number;
            productForm: string;
            packageSizeId: string;
            quantity: number;
            yieldPercent: number | null;
            startedAt: Date | null;
            completedAt: Date | null;
            outputLotId: string | null;
            jobNo: string;
            lossPercent: number | null;
            orderId: string | null;
            roastingBatchId: string | null;
            storekeeperById: string;
            materialId: string | null;
            plannedQuantity: number;
            actualQuantity: number | null;
            damagedPackages: number | null;
            actualCoffeeConsumedKg: number | null;
            actualPackagedWeightKg: number | null;
            coffeeLossKg: number | null;
        };
        message: string;
    }>;
    complete(id: string, dto: CompletePackagingJobDto, userId: string): Promise<{
        success: boolean;
        data: {
            jobId: string;
            jobNo: string;
            status: string;
            productForm: string;
            packageSize: string;
            actualQuantity: number;
            damagedPackages: number;
            actualCoffeeConsumedKg: number;
            actualPackagedWeightKg: number;
            coffeeLossKg: number;
            yieldPercent: number;
            lossPercent: number;
            finishedGoodsLot: {
                id: string;
                lotNo: string;
                totalWeightKg: number;
                packageCount: number | null;
                productForm: string | null;
                type: string;
                warehouseId: string;
            };
            consumedLots: {
                lotNo: string;
                lotId: string;
                quantityKg: number;
                origin: string;
            }[];
        };
        message: string;
    }>;
    cancel(id: string): Promise<{
        success: boolean;
        data: {
            success: boolean;
            message: string;
        };
        message: string;
    }>;
}
