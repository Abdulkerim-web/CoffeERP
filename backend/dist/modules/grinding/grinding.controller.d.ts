import { RoastLevel } from '@prisma/client';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { GrindingService } from './grinding.service';
import { CreateGrindingJobDto } from './dto/create-grinding-job.dto';
import { StartGrindingJobDto } from './dto/start-grinding-job.dto';
import { CompleteGrindingJobDto } from './dto/complete-grinding-job.dto';
export declare class GrindingController {
    private readonly svc;
    constructor(svc: GrindingService);
    getStats(): Promise<{
        success: boolean;
        data: {
            totalJobs: number;
            scheduledJobs: number;
            inProgressJobs: number;
            completedJobs: number;
            cancelledJobs: number;
            totalRoastedBeansUsedKg: number;
            totalGroundCoffeeProducedKg: number;
            totalGrindingLossKg: number;
            avgGrindingYieldPercent: number;
            avgGrindingLossPercent: number;
            roastedStock: {
                activeLots: number;
                availableKg: number;
                reservedKg: number;
                totalKg: number;
            };
            groundStock: {
                activeLots: number;
                availableKg: number;
                totalKg: number;
            };
        };
        message: string;
    }>;
    getEligibleLots(originId?: string, roastLevel?: RoastLevel): Promise<{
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
                roasting_jobs: {
                    id: string;
                    jobNo: string;
                };
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                batchNo: string;
                greenInputKg: number;
                roastedOutputKg: number | null;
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
        message: string;
    }>;
    findAll(query: PaginationDto & {
        status?: string;
        originId?: string;
        roastLevel?: RoastLevel;
        grindSize?: string;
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
            grinding_job_lots: ({
                inventory_lots: {
                    id: string;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    lotNo: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                    totalWeightKg: number;
                    availableWeightKg: number;
                    reservedWeightKg: number;
                    warehouses: {
                        name: string;
                        code: string;
                    };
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
            machines: {
                type: string;
                id: string;
                name: string;
                status: import(".prisma/client").$Enums.MachineStatus;
                model: string | null;
            } | null;
            output_lot: {
                type: string;
                id: string;
                lotNo: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel | null;
                totalWeightKg: number;
                availableWeightKg: number;
                warehouses: {
                    name: string;
                    code: string;
                };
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
            grinding_job_lots: ({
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
        };
        message: string;
    }>;
    getTraceability(id: string): Promise<{
        success: boolean;
        data: {
            grindingJob: {
                id: any;
                jobNo: any;
                status: any;
                origin: any;
                roastLevel: any;
                grindSize: any;
                machine: string | null;
                operator: any;
                plannedInputKg: any;
                actualInputKg: any;
                actualOutputKg: any;
                lossKg: any;
                yieldPercent: any;
                lossPercent: any;
                completedAt: any;
            };
            groundOutputLot: {
                id: any;
                lotNo: any;
                type: any;
                totalWeightKg: any;
                availableWeightKg: any;
                warehouse: any;
            } | null;
            sourceRoastedLotsCount: any;
            sourceLotsTraceability: any;
        };
        message: string;
    }>;
    create(dto: CreateGrindingJobDto, userId: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    startJob(id: string, dto: StartGrindingJobDto, userId: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    completeJob(id: string, dto: CompleteGrindingJobDto): Promise<{
        success: boolean;
        data: {
            jobId: string;
            jobNo: string;
            status: string;
            grindSize: string;
            actualInputKg: number;
            actualOutputKg: number;
            lossKg: number;
            yieldPercent: number;
            lossPercent: number;
            outputLot: {
                id: string;
                lotNo: string;
                totalWeightKg: number;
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
    cancelJob(id: string): Promise<{
        success: boolean;
        data: {
            success: boolean;
            message: string;
        };
        message: string;
    }>;
}
