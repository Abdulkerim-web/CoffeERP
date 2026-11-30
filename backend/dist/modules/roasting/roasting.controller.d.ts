import { PaginationDto } from '../../common/dto/pagination.dto';
import { RoastingService } from './roasting.service';
export declare class RoastingController {
    private readonly svc;
    constructor(svc: RoastingService);
    getOrderQueue(): Promise<{
        success: boolean;
        data: any[];
        message: string;
    }>;
    stats(): Promise<{
        success: boolean;
        data: {
            totalBatches: number;
            activeBatches: number;
            scheduledJobs: number;
            totalGreenUsed: number;
            totalRoasted: number;
            totalLossKg: number;
            avgYield: number;
            avgLossPercent: number;
        };
        message: string;
    }>;
    getDashboard(): Promise<{
        success: boolean;
        data: {
            stats: {
                todayBatches: number;
                todayRoastedKg: number;
                greenAvailableKg: number;
                roastedAvailableKg: number;
                roastedLotCount: number;
                pendingOrdersCount: number;
                pendingPackingJobs: number;
                pendingHandoversCount: number;
                discrepancyHandoversCount: number;
                totalBatches: number;
                activeBatches: number;
                scheduledJobs: number;
                totalGreenUsed: number;
                totalRoasted: number;
                totalLossKg: number;
                avgYield: number;
                avgLossPercent: number;
            };
            pendingHandovers: ({
                order: {
                    id: string;
                    status: import(".prisma/client").$Enums.OrderStatus;
                    customers: {
                        name: string;
                    };
                    orderNo: string;
                    priority: string;
                    isUrgent: boolean;
                } | null;
                coffee_origins: {
                    id: string;
                    name: string;
                    code: string;
                };
                storekeeper: {
                    id: string;
                    name: string;
                };
                lots: ({
                    inventory_lot: {
                        id: string;
                        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                        lotNo: string;
                    };
                } & {
                    id: string;
                    createdAt: Date;
                    quantityKg: number;
                    inventoryLotId: string;
                    sequence: number;
                    handoverId: string;
                })[];
            } & {
                id: string;
                status: import(".prisma/client").$Enums.GreenHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                verifiedAt: Date | null;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                productForm: string;
                resolvedAt: Date | null;
                expectedYieldPct: number;
                orderId: string | null;
                isUrgent: boolean;
                handoverNo: string;
                orderLineItemId: string | null;
                targetRoastedKg: number;
                customerTargetRoastedKg: number;
                reserveTargetRoastedKg: number;
                expectedLossPct: number;
                requiredGreenKg: number;
                customerGreenKg: number;
                reserveGreenKg: number;
                expectedCustomerLossKg: number;
                expectedReserveLossKg: number;
                isPreferredOrigin: boolean;
                existingReserveAtPrepKg: number;
                reserveDeficitAtPrepKg: number;
                reservePolicyKg: number;
                availableGreenAtPrepKg: number;
                shortageKg: number;
                plannedWeightKg: number;
                dispatchedWeightKg: number;
                receivedWeightKg: number | null;
                weightDifferenceKg: number | null;
                toleranceKg: number;
                storekeeperId: string;
                roasterId: string | null;
                dispatchedAt: Date;
                roasterNotes: string | null;
                discrepancyReason: string | null;
                discrepancyStatus: string;
                resolvedById: string | null;
                resolutionOutcome: string | null;
                authorizedWeightKg: number | null;
                resolutionNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                correctionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
            discrepancyHandovers: ({
                order: {
                    id: string;
                    status: import(".prisma/client").$Enums.OrderStatus;
                    customers: {
                        name: string;
                    };
                    orderNo: string;
                    priority: string;
                    isUrgent: boolean;
                } | null;
                coffee_origins: {
                    id: string;
                    name: string;
                    code: string;
                };
                storekeeper: {
                    id: string;
                    name: string;
                };
                lots: ({
                    inventory_lot: {
                        id: string;
                        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                        lotNo: string;
                    };
                } & {
                    id: string;
                    createdAt: Date;
                    quantityKg: number;
                    inventoryLotId: string;
                    sequence: number;
                    handoverId: string;
                })[];
            } & {
                id: string;
                status: import(".prisma/client").$Enums.GreenHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                verifiedAt: Date | null;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                productForm: string;
                resolvedAt: Date | null;
                expectedYieldPct: number;
                orderId: string | null;
                isUrgent: boolean;
                handoverNo: string;
                orderLineItemId: string | null;
                targetRoastedKg: number;
                customerTargetRoastedKg: number;
                reserveTargetRoastedKg: number;
                expectedLossPct: number;
                requiredGreenKg: number;
                customerGreenKg: number;
                reserveGreenKg: number;
                expectedCustomerLossKg: number;
                expectedReserveLossKg: number;
                isPreferredOrigin: boolean;
                existingReserveAtPrepKg: number;
                reserveDeficitAtPrepKg: number;
                reservePolicyKg: number;
                availableGreenAtPrepKg: number;
                shortageKg: number;
                plannedWeightKg: number;
                dispatchedWeightKg: number;
                receivedWeightKg: number | null;
                weightDifferenceKg: number | null;
                toleranceKg: number;
                storekeeperId: string;
                roasterId: string | null;
                dispatchedAt: Date;
                roasterNotes: string | null;
                discrepancyReason: string | null;
                discrepancyStatus: string;
                resolvedById: string | null;
                resolutionOutcome: string | null;
                authorizedWeightKg: number | null;
                resolutionNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                correctionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
            orderQueue: any[];
            activeBatches: ({
                roasting_jobs: {
                    orders: {
                        id: string;
                        customers: {
                            name: string;
                        };
                        orderNo: string;
                        priority: string;
                        isUrgent: boolean;
                    } | null;
                    coffee_origins: {
                        id: string;
                        name: string;
                        code: string;
                    };
                    roasting_job_lots: ({
                        inventory_lots: {
                            id: string;
                            grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                            lotNo: string;
                        };
                    } & {
                        id: string;
                        createdAt: Date;
                        quantityKg: number;
                        inventoryLotId: string;
                        roastingJobId: string;
                        sequence: number;
                    })[];
                    machines: {
                        id: string;
                        name: string;
                        status: import(".prisma/client").$Enums.MachineStatus;
                        machineId: string;
                    } | null;
                    green_handover: {
                        id: string;
                        status: import(".prisma/client").$Enums.GreenHandoverStatus;
                        handoverNo: string;
                        dispatchedWeightKg: number;
                        receivedWeightKg: number | null;
                        authorizedWeightKg: number | null;
                        storekeeper: {
                            name: string;
                        };
                    } | null;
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
            })[];
            scheduledJobs: any[];
            recentCompletedBatches: {
                roastLossKg: number;
                roasting_jobs: {
                    orders: {
                        id: string;
                        orderNo: string;
                    } | null;
                    coffee_origins: {
                        id: string;
                        name: string;
                        code: string;
                    };
                    machines: {
                        id: string;
                        name: string;
                    } | null;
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
                output_lot: {
                    id: string;
                    lotNo: string;
                    totalWeightKg: number;
                    availableWeightKg: number;
                    warehouses: {
                        name: string;
                    };
                } | null;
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
            }[];
            eligibleGreenLots: ({
                receiving_records: {
                    id: string;
                    status: string;
                    suppliers: {
                        id: string;
                        name: string;
                    };
                    grnNo: string;
                    netWeightKg: number;
                    acceptedWeightKg: number | null;
                    confirmedAt: Date | null;
                } | null;
                coffee_origins: {
                    id: string;
                    name: string;
                    region: string;
                    code: string;
                };
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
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
            })[];
            greenByOrigin: {
                originId: string;
                originName: string;
                code: string;
                availableKg: number;
                reservedKg: number;
                lotCount: number;
            }[];
            roastedLots: ({
                coffee_origins: {
                    id: string;
                    name: string;
                    code: string;
                };
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
                roasting_batch_output: {
                    id: string;
                    batchNo: string;
                    yieldPercent: number | null;
                    completedAt: Date | null;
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
            }[];
            yieldStandards: {
                description: string | null;
                id: string;
                createdAt: Date;
                updatedAt: Date;
                isActive: boolean;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                expectedYieldPct: number;
                minYieldPct: number;
            }[];
        };
        message: string;
    }>;
    getEligibleLots(originId?: string): Promise<{
        success: boolean;
        data: ({
            receiving_records: {
                id: string;
                status: string;
                suppliers: {
                    id: string;
                    name: string;
                };
                grnNo: string;
                netWeightKg: number;
                acceptedWeightKg: number | null;
                confirmedAt: Date | null;
            } | null;
            coffee_origins: {
                id: string;
                name: string;
                region: string;
                code: string;
            };
            warehouses: {
                id: string;
                name: string;
                code: string;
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
        })[];
        message: string;
    }>;
    getBatches(q: PaginationDto & {
        jobId?: string;
        status?: string;
    }): Promise<{
        success: boolean;
        data: {
            roastLossKg: number | null;
            lossPercent: number | null;
            roasting_jobs: {
                users: {
                    id: string;
                    email: string;
                    name: string;
                } | null;
                coffee_origins: {
                    id: string;
                    name: string;
                    region: string;
                    code: string;
                };
                roasting_job_lots: ({
                    inventory_lots: {
                        id: string;
                        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                        lotNo: string;
                        totalWeightKg: number;
                    };
                } & {
                    id: string;
                    createdAt: Date;
                    quantityKg: number;
                    inventoryLotId: string;
                    roastingJobId: string;
                    sequence: number;
                })[];
                machines: {
                    id: string;
                    name: string;
                    model: string | null;
                } | null;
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
                    id: string;
                    name: string;
                    code: string;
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
    getBatch(batchId: string): Promise<{
        success: boolean;
        data: {
            roastLossKg: number | null;
            lossPercent: number | null;
            roasting_jobs: {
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
                roasting_job_lots: ({
                    inventory_lots: {
                        receiving_records: ({
                            suppliers: {
                                id: string;
                                email: string | null;
                                name: string;
                                phone: string;
                                createdAt: Date;
                                updatedAt: Date;
                                businessType: string | null;
                                address: string | null;
                                tinNumber: string | null;
                                contactPerson: string | null;
                                isActive: boolean;
                                notes: string | null;
                                userId: string | null;
                                region: string | null;
                                taxId: string | null;
                                bankName: string | null;
                                bankAccountNo: string | null;
                                registrationNo: string | null;
                                origins: string[];
                                supplierId: string;
                                rating: number;
                                performanceScore: number;
                                onTimeDeliveryPct: number;
                                qualityPassPct: number;
                                lastDeliveryDate: Date | null;
                                totalDeliveries: number;
                                verificationStatus: string;
                                verifiedAt: Date | null;
                                avgBeanQuality: number;
                                avgService: number;
                                avgTimeliness: number;
                                totalEvaluations: number;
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
                } & {
                    id: string;
                    createdAt: Date;
                    quantityKg: number;
                    inventoryLotId: string;
                    roastingJobId: string;
                    sequence: number;
                })[];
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
        };
        message: string;
    }>;
    findAll(q: PaginationDto & {
        status?: string;
        originId?: string;
    }): Promise<{
        success: boolean;
        data: ({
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
            roasting_job_lots: ({
                inventory_lots: {
                    id: string;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    lotNo: string;
                    totalWeightKg: number;
                    availableWeightKg: number;
                    reservedWeightKg: number;
                };
            } & {
                id: string;
                createdAt: Date;
                quantityKg: number;
                inventoryLotId: string;
                roastingJobId: string;
                sequence: number;
            })[];
            machines: {
                id: string;
                name: string;
                status: import(".prisma/client").$Enums.MachineStatus;
                model: string | null;
            } | null;
            roasting_batches: ({
                output_lot: {
                    type: string;
                    id: string;
                    lotNo: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                    totalWeightKg: number;
                } | null;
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
            orders: {
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                orderNo: string;
                green_coffee_handovers: {
                    id: string;
                    status: import(".prisma/client").$Enums.GreenHandoverStatus;
                    originId: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel;
                    handoverNo: string;
                    dispatchedWeightKg: number;
                    receivedWeightKg: number | null;
                    weightDifferenceKg: number | null;
                    toleranceKg: number;
                    discrepancyStatus: string;
                    authorizedWeightKg: number | null;
                }[];
                isUrgent: boolean;
            } | null;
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
            inventory_lots: {
                receiving_records: ({
                    suppliers: {
                        name: string;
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
            roasting_job_lots: ({
                inventory_lots: {
                    receiving_records: ({
                        suppliers: {
                            name: string;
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
            } & {
                id: string;
                createdAt: Date;
                quantityKg: number;
                inventoryLotId: string;
                roastingJobId: string;
                sequence: number;
            })[];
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
            roasting_batches: ({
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
            green_handover: {
                id: string;
                status: import(".prisma/client").$Enums.GreenHandoverStatus;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                verifiedAt: Date | null;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                productForm: string;
                resolvedAt: Date | null;
                expectedYieldPct: number;
                orderId: string | null;
                isUrgent: boolean;
                handoverNo: string;
                orderLineItemId: string | null;
                targetRoastedKg: number;
                customerTargetRoastedKg: number;
                reserveTargetRoastedKg: number;
                expectedLossPct: number;
                requiredGreenKg: number;
                customerGreenKg: number;
                reserveGreenKg: number;
                expectedCustomerLossKg: number;
                expectedReserveLossKg: number;
                isPreferredOrigin: boolean;
                existingReserveAtPrepKg: number;
                reserveDeficitAtPrepKg: number;
                reservePolicyKg: number;
                availableGreenAtPrepKg: number;
                shortageKg: number;
                plannedWeightKg: number;
                dispatchedWeightKg: number;
                receivedWeightKg: number | null;
                weightDifferenceKg: number | null;
                toleranceKg: number;
                storekeeperId: string;
                roasterId: string | null;
                dispatchedAt: Date;
                roasterNotes: string | null;
                discrepancyReason: string | null;
                discrepancyStatus: string;
                resolvedById: string | null;
                resolutionOutcome: string | null;
                authorizedWeightKg: number | null;
                resolutionNotes: string | null;
                returnCount: number;
                returnedAt: Date | null;
                returnedById: string | null;
                returnReason: string | null;
                resubmittedAt: Date | null;
                resubmittedById: string | null;
                correctionHistory: import("@prisma/client/runtime/library").JsonValue | null;
            } | null;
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
        message: string;
    }>;
    create(body: any, uid: string): Promise<{
        success: boolean;
        data: ({
            users: {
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
                name: string;
            } | null;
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
        }) | null;
        message: string;
    }>;
    assignLots(id: string, lots: {
        lotId: string;
        quantityKg: number;
    }[]): Promise<{
        success: boolean;
        message: string;
        assignedLots: {
            lotNo: string;
            quantityKg: number;
            available: number;
            origin: string;
            sequence: number;
        }[];
        totalQuantity: number;
    }>;
    cancelJob(id: string, reason?: string, userId?: string): Promise<{
        success: boolean;
        message: string;
        job: {
            id: string;
            jobNo: string;
            origin: string;
            status: string;
        };
        handoverStatus: string | null;
        releasedQuantityKg: number;
        releasedLots: {
            lotId: string;
            lotNo: string;
            releasedKg: number;
        }[];
    }>;
    startBatch(id: string, body: any): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    completeBatch(batchId: string, body: any): Promise<{
        success: boolean;
        data: {
            success: boolean;
            alreadyCompleted: boolean;
            batch: any;
            yieldPercent: number;
            roastLossKg: number;
            lossPercent: number;
            greenInputKg: number;
            roastedOutputKg: number;
            outputLot: {
                id: any;
                lotNo: any;
                weightKg: number;
                roastLevel: any;
                origin: any;
            };
            deductionDetails: {
                lotNo: string;
                lotId: string;
                quantityKg: number;
                origin: string;
            }[];
            isAbnormalLoss: boolean;
            expectedYield: number | undefined;
            message: string;
        };
        message: string;
    }>;
}
