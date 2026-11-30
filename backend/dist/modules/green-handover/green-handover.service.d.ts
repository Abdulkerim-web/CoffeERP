import { Prisma, RoastLevel } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { DispatchGreenHandoverDto, DispatchReserveReplenishmentDto, ReportGreenShortageDto, ResolveGreenDiscrepancyDto, ResubmitHandoverDto, ReturnHandoverForCorrectionDto, VerifyGreenHandoverDto } from './dto/green-handover.dto';
export declare class GreenHandoverService {
    private readonly prisma;
    private readonly notifications?;
    constructor(prisma: PrismaService, notifications?: NotificationsService | undefined);
    private assertStorekeeperRole;
    private assertRoasterRole;
    getPolicyConfig(): Promise<{
        reservePolicyKg: number;
        toleranceKg: number;
    }>;
    private getEligibleReserveMap;
    private getInFlightReserveMap;
    getReserveOverview(): Promise<{
        policy: {
            reservePolicyKg: number;
            toleranceKg: number;
        };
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
        origins: {
            originId: string;
            originName: string;
            originCode: string;
            isPreferredOrigin: boolean;
            reserveTargetKg: number;
            currentEligibleReserveKg: number;
            reserveDeficitKg: number;
            inFlightReplenishmentKg: number;
            outstandingReplenishmentKg: number;
            unscheduledDeficitKg: number;
            effectiveDeficitKg: number;
            expectedYieldPct: number;
            expectedGreenRequiredKg: number;
            oldestLotAgeDays: number | null;
            lotCount: number;
            status: "CRITICAL" | "LOW" | "HEALTHY" | "REPLENISHING";
            activeReplenishments: {
                id: string;
                handoverNo: string;
                status: import(".prisma/client").$Enums.GreenHandoverStatus;
                isStandalone: boolean;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                reserveTargetRoastedKg: number;
                requiredGreenKg: number;
                dispatchedWeightKg: number;
                dispatchedAt: Date;
                roastingJobNo: string | null;
                roastingJobStatus: string | null;
            }[];
        }[];
        recentReplenishmentHistory: never[] | ({
            coffee_origins: {
                id: string;
                name: string;
                code: string;
            };
            storekeeper: {
                id: string;
                name: string;
            };
            roaster: {
                id: string;
                name: string;
            } | null;
            roasting_job: {
                id: string;
                status: string;
                jobNo: string;
                customerProducedKg: number;
                reserveProducedKg: number;
            } | null;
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
            correctionHistory: Prisma.JsonValue | null;
        })[];
        summary: {
            preferredOriginsCount: number;
            totalTargetKg: number;
            totalEligibleReserveKg: number;
            totalDeficitKg: number;
            totalEffectiveDeficitKg: number;
            totalInFlightKg: number;
        };
    }>;
    previewStandaloneReserveReplenishment(originId: string, roastLevel: RoastLevel): Promise<{
        origin: {
            id: string;
            name: string;
            code: string;
        };
        roastLevel: import(".prisma/client").$Enums.RoastLevel;
        reserveTargetKg: number;
        existingEligibleReserveKg: number;
        outstandingReplenishmentKg: number;
        netDeficitKg: number;
        finishedReplenishmentTargetKg: number;
        expectedYieldPct: number;
        expectedLossPct: number;
        requiredGreenKg: number;
        expectedLossKg: number;
        availableGreenKg: number;
        shortageKg: number;
        remainingGreenAfterKg: number;
        isOperationPermitted: boolean;
        toleranceKg: number;
        eligibleGreenLots: ({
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
        suggestedAllocations: {
            lotId: string;
            lotNo: string;
            quantityKg: number;
            availableWeightKg: number;
        }[];
        eligibleRoasters: {
            id: string;
            email: string;
            name: string;
        }[];
    }>;
    getApprovedDemandQueue(): Promise<{
        policy: {
            reservePolicyKg: number;
            toleranceKg: number;
        };
        eligibleRoasters: {
            id: string;
            email: string;
            name: string;
        }[];
        items: any[];
    }>;
    findAll(query?: {
        status?: string;
        orderId?: string;
    }): Promise<({
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    })[]>;
    findOne(id: string): Promise<{
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    }>;
    getRoasterVerificationQueue(): Promise<({
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    })[]>;
    getReturnedForCorrectionQueue(): Promise<{
        policy: {
            reservePolicyKg: number;
            toleranceKg: number;
        };
        items: {
            eligibleGreenLots: {
                heldByThisHandoverKg: number;
                editableAvailableKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
            }[];
            recalculatedPlan: import("./green-handover.constants").ProductionReservePlanResult;
            toleranceKg: number;
            order: {
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                customers: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                approvedAt: Date | null;
                orderNo: string;
                deliveryDate: Date | null;
                priority: string;
                isUrgent: boolean;
            } | null;
            coffee_origins: {
                id: string;
                name: string;
                region: string;
                code: string;
                isPreferredReserve: boolean;
                reserveTargetKg: number;
            };
            order_line_item: {
                id: string;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                productForm: string | null;
                weightKg: number;
                reservedFromStockKg: number;
                productionRequiredKg: number;
                producedQtyKg: number;
            } | null;
            storekeeper: {
                id: string;
                email: string;
                name: string;
            };
            roaster: {
                id: string;
                email: string;
                name: string;
            } | null;
            resolved_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            returned_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            resubmitted_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            roasting_job: {
                id: string;
                status: string;
                jobNo: string;
                targetWeightKg: number;
            } | null;
            lots: ({
                inventory_lot: {
                    id: string;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    lotNo: string;
                    availableWeightKg: number;
                    reservedWeightKg: number;
                    warehouses: {
                        id: string;
                        name: string;
                        code: string;
                    };
                };
            } & {
                id: string;
                createdAt: Date;
                quantityKg: number;
                inventoryLotId: string;
                sequence: number;
                handoverId: string;
            })[];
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
            correctionHistory: Prisma.JsonValue | null;
        }[];
    }>;
    returnForCorrection(handoverId: string, roasterId: string, dto: ReturnHandoverForCorrectionDto): Promise<{
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    }>;
    resubmitCorrectedHandover(handoverId: string, storekeeperId: string, dto: ResubmitHandoverDto): Promise<{
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    }>;
    dispatchStandaloneReserveReplenishment(storekeeperId: string, dto: DispatchReserveReplenishmentDto): Promise<{
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    }>;
    dispatchHandover(storekeeperId: string, dto: DispatchGreenHandoverDto): Promise<{
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    }>;
    verifyHandover(handoverId: string, roasterId: string, dto: VerifyGreenHandoverDto): Promise<{
        matched: boolean;
        handover: {
            order: {
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                customers: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                approvedAt: Date | null;
                orderNo: string;
                deliveryDate: Date | null;
                priority: string;
                isUrgent: boolean;
            } | null;
            coffee_origins: {
                id: string;
                name: string;
                region: string;
                code: string;
                isPreferredReserve: boolean;
                reserveTargetKg: number;
            };
            order_line_item: {
                id: string;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                productForm: string | null;
                weightKg: number;
                reservedFromStockKg: number;
                productionRequiredKg: number;
                producedQtyKg: number;
            } | null;
            storekeeper: {
                id: string;
                email: string;
                name: string;
            };
            roaster: {
                id: string;
                email: string;
                name: string;
            } | null;
            resolved_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            returned_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            resubmitted_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            roasting_job: {
                id: string;
                status: string;
                jobNo: string;
                targetWeightKg: number;
            } | null;
            lots: ({
                inventory_lot: {
                    id: string;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    lotNo: string;
                    availableWeightKg: number;
                    reservedWeightKg: number;
                    warehouses: {
                        id: string;
                        name: string;
                        code: string;
                    };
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
            correctionHistory: Prisma.JsonValue | null;
        };
        roastingJob: {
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
        reason?: undefined;
    } | {
        matched: boolean;
        handover: {
            order: {
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                customers: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                approvedAt: Date | null;
                orderNo: string;
                deliveryDate: Date | null;
                priority: string;
                isUrgent: boolean;
            } | null;
            coffee_origins: {
                id: string;
                name: string;
                region: string;
                code: string;
                isPreferredReserve: boolean;
                reserveTargetKg: number;
            };
            order_line_item: {
                id: string;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                productForm: string | null;
                weightKg: number;
                reservedFromStockKg: number;
                productionRequiredKg: number;
                producedQtyKg: number;
            } | null;
            storekeeper: {
                id: string;
                email: string;
                name: string;
            };
            roaster: {
                id: string;
                email: string;
                name: string;
            } | null;
            resolved_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            returned_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            resubmitted_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            roasting_job: {
                id: string;
                status: string;
                jobNo: string;
                targetWeightKg: number;
            } | null;
            lots: ({
                inventory_lot: {
                    id: string;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    lotNo: string;
                    availableWeightKg: number;
                    reservedWeightKg: number;
                    warehouses: {
                        id: string;
                        name: string;
                        code: string;
                    };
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
            correctionHistory: Prisma.JsonValue | null;
        };
        roastingJob: null;
        reason: string;
    }>;
    private releaseHandoverLotsTx;
    resolveDiscrepancy(handoverId: string, managerId: string, dto: ResolveGreenDiscrepancyDto): Promise<({
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    }) | {
        handover: {
            order: {
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                customers: {
                    id: string;
                    name: string;
                    customerId: string;
                };
                approvedAt: Date | null;
                orderNo: string;
                deliveryDate: Date | null;
                priority: string;
                isUrgent: boolean;
            } | null;
            coffee_origins: {
                id: string;
                name: string;
                region: string;
                code: string;
                isPreferredReserve: boolean;
                reserveTargetKg: number;
            };
            order_line_item: {
                id: string;
                originId: string;
                roastLevel: import(".prisma/client").$Enums.RoastLevel;
                productForm: string | null;
                weightKg: number;
                reservedFromStockKg: number;
                productionRequiredKg: number;
                producedQtyKg: number;
            } | null;
            storekeeper: {
                id: string;
                email: string;
                name: string;
            };
            roaster: {
                id: string;
                email: string;
                name: string;
            } | null;
            resolved_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            returned_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            resubmitted_by: {
                id: string;
                email: string;
                name: string;
            } | null;
            roasting_job: {
                id: string;
                status: string;
                jobNo: string;
                targetWeightKg: number;
            } | null;
            lots: ({
                inventory_lot: {
                    id: string;
                    grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                    lotNo: string;
                    availableWeightKg: number;
                    reservedWeightKg: number;
                    warehouses: {
                        id: string;
                        name: string;
                        code: string;
                    };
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
            correctionHistory: Prisma.JsonValue | null;
        };
        roastingJob: {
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
    }>;
    cancelHandover(handoverId: string, userId: string, reason?: string): Promise<{
        order: {
            id: string;
            status: import(".prisma/client").$Enums.OrderStatus;
            customers: {
                id: string;
                name: string;
                customerId: string;
            };
            approvedAt: Date | null;
            orderNo: string;
            deliveryDate: Date | null;
            priority: string;
            isUrgent: boolean;
        } | null;
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
            isPreferredReserve: boolean;
            reserveTargetKg: number;
        };
        order_line_item: {
            id: string;
            originId: string;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            productForm: string | null;
            weightKg: number;
            reservedFromStockKg: number;
            productionRequiredKg: number;
            producedQtyKg: number;
        } | null;
        storekeeper: {
            id: string;
            email: string;
            name: string;
        };
        roaster: {
            id: string;
            email: string;
            name: string;
        } | null;
        resolved_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        returned_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        resubmitted_by: {
            id: string;
            email: string;
            name: string;
        } | null;
        roasting_job: {
            id: string;
            status: string;
            jobNo: string;
            targetWeightKg: number;
        } | null;
        lots: ({
            inventory_lot: {
                id: string;
                grade: import(".prisma/client").$Enums.CoffeeGrade | null;
                lotNo: string;
                availableWeightKg: number;
                reservedWeightKg: number;
                warehouses: {
                    id: string;
                    name: string;
                    code: string;
                };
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
        correctionHistory: Prisma.JsonValue | null;
    }>;
    reportShortage(userId: string, dto: ReportGreenShortageDto): Promise<{
        reported: boolean;
        message: string;
    }>;
    private createUnlockedRoastingJobTx;
}
