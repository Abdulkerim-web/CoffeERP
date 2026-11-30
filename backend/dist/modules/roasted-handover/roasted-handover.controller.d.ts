import { RoastedHandoverService } from './roasted-handover.service';
export declare class RoastedHandoverController {
    private readonly svc;
    constructor(svc: RoastedHandoverService);
    roasterQueue(): Promise<{
        success: boolean;
        data: {
            readyBatches: ({
                roasting_jobs: {
                    orders: {
                        id: string;
                        customers: {
                            name: string;
                        };
                        orderNo: string;
                        isUrgent: boolean;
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
                output_lot: ({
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
                }) | null;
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
            })[];
            returnedHandovers: ({
                order: {
                    id: string;
                    customers: {
                        name: string;
                    };
                    orderNo: string;
                    isUrgent: boolean;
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
                storekeeper: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roaster: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                };
                returned_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                resubmitted_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roasting_job: {
                    id: string;
                    reserveTargetKg: number;
                    jobNo: string;
                    customerTargetKg: number;
                };
                inventory_lot: {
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
                roasting_batch: {
                    id: string;
                    batchNo: string;
                    greenInputKg: number;
                    roastedOutputKg: number | null;
                    yieldPercent: number | null;
                    completedAt: Date | null;
                };
            } & {
                id: string;
                status: import(".prisma/client").$Enums.RoastedHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                originId: string;
                sentAt: Date;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                reserveAllocatedKg: number;
                productForm: string;
                lotId: string;
                roastingJobId: string;
                orderId: string | null;
                roastingBatchId: string;
                handoverNo: string;
                weightDifferenceKg: number | null;
                storekeeperId: string | null;
                roasterId: string;
                roasterNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                batchProducedKg: number;
                roasterReportedKg: number;
                customerAllocatedKg: number;
                storekeeperReceivedKg: number | null;
                acceptedCustomerKg: number | null;
                acceptedReserveKg: number | null;
                acceptedAt: Date | null;
                storekeeperNotes: string | null;
                revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
            recentHandovers: ({
                order: {
                    id: string;
                    customers: {
                        name: string;
                    };
                    orderNo: string;
                    isUrgent: boolean;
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
                storekeeper: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roaster: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                };
                returned_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                resubmitted_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roasting_job: {
                    id: string;
                    reserveTargetKg: number;
                    jobNo: string;
                    customerTargetKg: number;
                };
                inventory_lot: {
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
                roasting_batch: {
                    id: string;
                    batchNo: string;
                    greenInputKg: number;
                    roastedOutputKg: number | null;
                    yieldPercent: number | null;
                    completedAt: Date | null;
                };
            } & {
                id: string;
                status: import(".prisma/client").$Enums.RoastedHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                originId: string;
                sentAt: Date;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                reserveAllocatedKg: number;
                productForm: string;
                lotId: string;
                roastingJobId: string;
                orderId: string | null;
                roastingBatchId: string;
                handoverNo: string;
                weightDifferenceKg: number | null;
                storekeeperId: string | null;
                roasterId: string;
                roasterNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                batchProducedKg: number;
                roasterReportedKg: number;
                customerAllocatedKg: number;
                storekeeperReceivedKg: number | null;
                acceptedCustomerKg: number | null;
                acceptedReserveKg: number | null;
                acceptedAt: Date | null;
                storekeeperNotes: string | null;
                revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
        };
    }>;
    storekeeperQueue(): Promise<{
        success: boolean;
        data: {
            pendingHandovers: ({
                order: {
                    id: string;
                    customers: {
                        name: string;
                    };
                    orderNo: string;
                    isUrgent: boolean;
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
                storekeeper: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roaster: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                };
                returned_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                resubmitted_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roasting_job: {
                    id: string;
                    reserveTargetKg: number;
                    jobNo: string;
                    customerTargetKg: number;
                };
                inventory_lot: {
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
                roasting_batch: {
                    id: string;
                    batchNo: string;
                    greenInputKg: number;
                    roastedOutputKg: number | null;
                    yieldPercent: number | null;
                    completedAt: Date | null;
                };
            } & {
                id: string;
                status: import(".prisma/client").$Enums.RoastedHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                originId: string;
                sentAt: Date;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                reserveAllocatedKg: number;
                productForm: string;
                lotId: string;
                roastingJobId: string;
                orderId: string | null;
                roastingBatchId: string;
                handoverNo: string;
                weightDifferenceKg: number | null;
                storekeeperId: string | null;
                roasterId: string;
                roasterNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                batchProducedKg: number;
                roasterReportedKg: number;
                customerAllocatedKg: number;
                storekeeperReceivedKg: number | null;
                acceptedCustomerKg: number | null;
                acceptedReserveKg: number | null;
                acceptedAt: Date | null;
                storekeeperNotes: string | null;
                revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
            returnedHandovers: ({
                order: {
                    id: string;
                    customers: {
                        name: string;
                    };
                    orderNo: string;
                    isUrgent: boolean;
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
                storekeeper: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roaster: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                };
                returned_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                resubmitted_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roasting_job: {
                    id: string;
                    reserveTargetKg: number;
                    jobNo: string;
                    customerTargetKg: number;
                };
                inventory_lot: {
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
                roasting_batch: {
                    id: string;
                    batchNo: string;
                    greenInputKg: number;
                    roastedOutputKg: number | null;
                    yieldPercent: number | null;
                    completedAt: Date | null;
                };
            } & {
                id: string;
                status: import(".prisma/client").$Enums.RoastedHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                originId: string;
                sentAt: Date;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                reserveAllocatedKg: number;
                productForm: string;
                lotId: string;
                roastingJobId: string;
                orderId: string | null;
                roastingBatchId: string;
                handoverNo: string;
                weightDifferenceKg: number | null;
                storekeeperId: string | null;
                roasterId: string;
                roasterNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                batchProducedKg: number;
                roasterReportedKg: number;
                customerAllocatedKg: number;
                storekeeperReceivedKg: number | null;
                acceptedCustomerKg: number | null;
                acceptedReserveKg: number | null;
                acceptedAt: Date | null;
                storekeeperNotes: string | null;
                revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
            acceptedHandovers: ({
                order: {
                    id: string;
                    customers: {
                        name: string;
                    };
                    orderNo: string;
                    isUrgent: boolean;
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
                storekeeper: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roaster: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                };
                returned_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                resubmitted_by: {
                    id: string;
                    name: string;
                    role: import(".prisma/client").$Enums.UserRole;
                } | null;
                roasting_job: {
                    id: string;
                    reserveTargetKg: number;
                    jobNo: string;
                    customerTargetKg: number;
                };
                inventory_lot: {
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
                roasting_batch: {
                    id: string;
                    batchNo: string;
                    greenInputKg: number;
                    roastedOutputKg: number | null;
                    yieldPercent: number | null;
                    completedAt: Date | null;
                };
            } & {
                id: string;
                status: import(".prisma/client").$Enums.RoastedHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                originId: string;
                sentAt: Date;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                reserveAllocatedKg: number;
                productForm: string;
                lotId: string;
                roastingJobId: string;
                orderId: string | null;
                roastingBatchId: string;
                handoverNo: string;
                weightDifferenceKg: number | null;
                storekeeperId: string | null;
                roasterId: string;
                roasterNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                batchProducedKg: number;
                roasterReportedKg: number;
                customerAllocatedKg: number;
                storekeeperReceivedKg: number | null;
                acceptedCustomerKg: number | null;
                acceptedReserveKg: number | null;
                acceptedAt: Date | null;
                storekeeperNotes: string | null;
                revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
        };
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        data: {
            order: {
                id: string;
                customers: {
                    name: string;
                };
                orderNo: string;
                isUrgent: boolean;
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
            storekeeper: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roaster: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
            returned_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            resubmitted_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roasting_job: {
                id: string;
                reserveTargetKg: number;
                jobNo: string;
                customerTargetKg: number;
            };
            inventory_lot: {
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
            roasting_batch: {
                id: string;
                batchNo: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
                yieldPercent: number | null;
                completedAt: Date | null;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.RoastedHandoverStatus;
            createdAt: Date;
            updatedAt: Date;
            originId: string;
            sentAt: Date;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            reserveAllocatedKg: number;
            productForm: string;
            lotId: string;
            roastingJobId: string;
            orderId: string | null;
            roastingBatchId: string;
            handoverNo: string;
            weightDifferenceKg: number | null;
            storekeeperId: string | null;
            roasterId: string;
            roasterNotes: string | null;
            returnCount: number;
            returnedAt: Date | null;
            returnedById: string | null;
            returnReason: string | null;
            resubmittedAt: Date | null;
            resubmittedById: string | null;
            batchProducedKg: number;
            roasterReportedKg: number;
            customerAllocatedKg: number;
            storekeeperReceivedKg: number | null;
            acceptedCustomerKg: number | null;
            acceptedReserveKg: number | null;
            acceptedAt: Date | null;
            storekeeperNotes: string | null;
            revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
        };
    }>;
    send(roasterId: string, body: {
        roastingBatchId: string;
        roasterReportedKg: number;
        roasterNotes?: string;
    }): Promise<{
        success: boolean;
        alreadySent: boolean;
        handover: {
            order: {
                id: string;
                customers: {
                    name: string;
                };
                orderNo: string;
                isUrgent: boolean;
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
            storekeeper: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roaster: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
            returned_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            resubmitted_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roasting_job: {
                id: string;
                reserveTargetKg: number;
                jobNo: string;
                customerTargetKg: number;
            };
            inventory_lot: {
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
            roasting_batch: {
                id: string;
                batchNo: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
                yieldPercent: number | null;
                completedAt: Date | null;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.RoastedHandoverStatus;
            createdAt: Date;
            updatedAt: Date;
            originId: string;
            sentAt: Date;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            reserveAllocatedKg: number;
            productForm: string;
            lotId: string;
            roastingJobId: string;
            orderId: string | null;
            roastingBatchId: string;
            handoverNo: string;
            weightDifferenceKg: number | null;
            storekeeperId: string | null;
            roasterId: string;
            roasterNotes: string | null;
            returnCount: number;
            returnedAt: Date | null;
            returnedById: string | null;
            returnReason: string | null;
            resubmittedAt: Date | null;
            resubmittedById: string | null;
            batchProducedKg: number;
            roasterReportedKg: number;
            customerAllocatedKg: number;
            storekeeperReceivedKg: number | null;
            acceptedCustomerKg: number | null;
            acceptedReserveKg: number | null;
            acceptedAt: Date | null;
            storekeeperNotes: string | null;
            revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
        };
        message: string;
    }>;
    accept(id: string, storekeeperId: string, body: {
        storekeeperReceivedKg: number;
        storekeeperNotes?: string;
    }): Promise<{
        success: boolean;
        alreadyAccepted: boolean;
        handover: {
            order: {
                id: string;
                customers: {
                    name: string;
                };
                orderNo: string;
                isUrgent: boolean;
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
            storekeeper: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roaster: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
            returned_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            resubmitted_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roasting_job: {
                id: string;
                reserveTargetKg: number;
                jobNo: string;
                customerTargetKg: number;
            };
            inventory_lot: {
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
            roasting_batch: {
                id: string;
                batchNo: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
                yieldPercent: number | null;
                completedAt: Date | null;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.RoastedHandoverStatus;
            createdAt: Date;
            updatedAt: Date;
            originId: string;
            sentAt: Date;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            reserveAllocatedKg: number;
            productForm: string;
            lotId: string;
            roastingJobId: string;
            orderId: string | null;
            roastingBatchId: string;
            handoverNo: string;
            weightDifferenceKg: number | null;
            storekeeperId: string | null;
            roasterId: string;
            roasterNotes: string | null;
            returnCount: number;
            returnedAt: Date | null;
            returnedById: string | null;
            returnReason: string | null;
            resubmittedAt: Date | null;
            resubmittedById: string | null;
            batchProducedKg: number;
            roasterReportedKg: number;
            customerAllocatedKg: number;
            storekeeperReceivedKg: number | null;
            acceptedCustomerKg: number | null;
            acceptedReserveKg: number | null;
            acceptedAt: Date | null;
            storekeeperNotes: string | null;
            revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
        };
        message: string;
    }>;
    returnForReview(id: string, storekeeperId: string, body: {
        storekeeperReceivedKg: number;
        returnReason: string;
        storekeeperNotes?: string;
    }): Promise<{
        success: boolean;
        handover: {
            order: {
                id: string;
                customers: {
                    name: string;
                };
                orderNo: string;
                isUrgent: boolean;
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
            storekeeper: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roaster: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
            returned_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            resubmitted_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roasting_job: {
                id: string;
                reserveTargetKg: number;
                jobNo: string;
                customerTargetKg: number;
            };
            inventory_lot: {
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
            roasting_batch: {
                id: string;
                batchNo: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
                yieldPercent: number | null;
                completedAt: Date | null;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.RoastedHandoverStatus;
            createdAt: Date;
            updatedAt: Date;
            originId: string;
            sentAt: Date;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            reserveAllocatedKg: number;
            productForm: string;
            lotId: string;
            roastingJobId: string;
            orderId: string | null;
            roastingBatchId: string;
            handoverNo: string;
            weightDifferenceKg: number | null;
            storekeeperId: string | null;
            roasterId: string;
            roasterNotes: string | null;
            returnCount: number;
            returnedAt: Date | null;
            returnedById: string | null;
            returnReason: string | null;
            resubmittedAt: Date | null;
            resubmittedById: string | null;
            batchProducedKg: number;
            roasterReportedKg: number;
            customerAllocatedKg: number;
            storekeeperReceivedKg: number | null;
            acceptedCustomerKg: number | null;
            acceptedReserveKg: number | null;
            acceptedAt: Date | null;
            storekeeperNotes: string | null;
            revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
        };
        message: string;
    }>;
    resubmit(id: string, roasterId: string, body: {
        roasterReportedKg: number;
        roasterNotes?: string;
    }): Promise<{
        success: boolean;
        handover: {
            order: {
                id: string;
                customers: {
                    name: string;
                };
                orderNo: string;
                isUrgent: boolean;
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
            storekeeper: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roaster: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            };
            returned_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            resubmitted_by: {
                id: string;
                name: string;
                role: import(".prisma/client").$Enums.UserRole;
            } | null;
            roasting_job: {
                id: string;
                reserveTargetKg: number;
                jobNo: string;
                customerTargetKg: number;
            };
            inventory_lot: {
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
            roasting_batch: {
                id: string;
                batchNo: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
                yieldPercent: number | null;
                completedAt: Date | null;
            };
        } & {
            id: string;
            status: import(".prisma/client").$Enums.RoastedHandoverStatus;
            createdAt: Date;
            updatedAt: Date;
            originId: string;
            sentAt: Date;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            reserveAllocatedKg: number;
            productForm: string;
            lotId: string;
            roastingJobId: string;
            orderId: string | null;
            roastingBatchId: string;
            handoverNo: string;
            weightDifferenceKg: number | null;
            storekeeperId: string | null;
            roasterId: string;
            roasterNotes: string | null;
            returnCount: number;
            returnedAt: Date | null;
            returnedById: string | null;
            returnReason: string | null;
            resubmittedAt: Date | null;
            resubmittedById: string | null;
            batchProducedKg: number;
            roasterReportedKg: number;
            customerAllocatedKg: number;
            storekeeperReceivedKg: number | null;
            acceptedCustomerKg: number | null;
            acceptedReserveKg: number | null;
            acceptedAt: Date | null;
            storekeeperNotes: string | null;
            revisionHistory: import("@prisma/client/runtime/library").JsonValue | null;
        };
        message: string;
    }>;
}
