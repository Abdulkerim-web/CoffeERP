import { ReportsService } from './reports.service';
export declare class ReportsController {
    private readonly reportsService;
    constructor(reportsService: ReportsService);
    dashboard(): Promise<{
        success: boolean;
        data: {
            revenue: {
                thisMonth: number;
            };
            activeOrders: number;
            pendingOrdersCount: number;
            totalStockKg: number;
            totalInventoryValueETB: number;
            totalLotsCount: number;
            warehousesCount: number;
            pendingApprovals: number;
            recentActivity: ({
                users: {
                    name: string;
                } | null;
            } & {
                id: string;
                createdAt: Date;
                notes: string | null;
                userId: string | null;
                ipAddress: string | null;
                userAgent: string | null;
                action: import(".prisma/client").$Enums.AuditAction;
                entityType: string;
                entityId: string | null;
                entityNo: string | null;
                oldValues: import("@prisma/client/runtime/library").JsonValue | null;
                newValues: import("@prisma/client/runtime/library").JsonValue | null;
            })[];
            topOrigins: {
                originId: string;
                name: string;
                availableKg: number;
                totalKg: number;
            }[];
            orderStatusDistribution: {
                status: import(".prisma/client").$Enums.OrderStatus;
                count: number;
            }[];
            machines: {
                type: string;
                id: string;
                name: string;
                status: import(".prisma/client").$Enums.MachineStatus;
            }[];
        };
        message: string;
    }>;
    sales(from: string, to: string): Promise<{
        success: boolean;
        data: {
            orders: ({
                customers: {
                    name: string;
                };
                order_line_items: ({
                    coffee_origins: {
                        name: string;
                    };
                } & {
                    id: string;
                    createdAt: Date;
                    originId: string;
                    roastLevel: import(".prisma/client").$Enums.RoastLevel;
                    productForm: string | null;
                    packageSizeId: string;
                    packagingMaterialId: string | null;
                    quantity: number;
                    orderId: string;
                    weightKg: number;
                    reservedFromStockKg: number;
                    productionRequiredKg: number;
                    producedQtyKg: number;
                    unitPrice: number;
                    lineTotal: number;
                })[];
                users_orders_createdByIdTousers: {
                    name: string;
                };
            } & {
                currency: string;
                id: string;
                status: import(".prisma/client").$Enums.OrderStatus;
                createdAt: Date;
                updatedAt: Date;
                customerId: string;
                notes: string | null;
                createdById: string;
                approvedById: string | null;
                approvedAt: Date | null;
                rejectionReason: string | null;
                paymentTerms: string | null;
                orderNo: string;
                totalAmount: number;
                deliveryDate: Date | null;
                confirmedAt: Date | null;
                rejectedAt: Date | null;
                priority: string;
                branchId: string | null;
                confirmedById: string | null;
                rejectedById: string | null;
                subtotal: number;
                taxAmount: number;
                deliveryAddress: string | null;
                customerInstructions: string | null;
                cancellationReason: string | null;
                cancelledAt: Date | null;
                fulfillmentType: string;
                isUrgent: boolean;
                requiresProduction: boolean;
            })[];
            totalRevenue: number;
            totalOrders: number;
            averageOrderValue: number;
        };
        message: string;
    }>;
    inventory(): Promise<{
        success: boolean;
        data: {
            lots: ({
                coffee_origins: {
                    name: string;
                };
                warehouses: {
                    name: string;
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
            totalGreenKg: number;
            totalRoastedKg: number;
            totalLots: number;
        };
        message: string;
    }>;
    revenueTrend(): Promise<{
        success: boolean;
        data: {
            month: string;
            year: number;
            revenue: number;
        }[];
        message: string;
    }>;
    coffeeSalesBreakdown(from?: string, to?: string): Promise<{
        success: boolean;
        data: {
            summary: {
                totalOrders: number;
                totalVolumeKg: number;
                totalSubtotalETB: number;
                totalOrderValueETB: number;
            };
            byOrigin: {
                name: string;
                volumeKg: number;
                revenueETB: number;
                orderCount: number;
            }[];
            byCategory: {
                volumeKg: number;
                revenueETB: number;
                name: string;
                lineCount: number;
            }[];
            byRoastLevel: {
                volumeKg: number;
                revenueETB: number;
                name: string;
            }[];
            byProductForm: {
                volumeKg: number;
                revenueETB: number;
                name: string;
            }[];
            byPackaging: {
                volumeKg: number;
                revenueETB: number;
                name: string;
            }[];
            topConfigurations: {
                volumeKg: number;
                revenueETB: number;
                avgPricePerKg: number;
                label: string;
                origin: string;
                category: string;
            }[];
        };
        message: string;
    }>;
}
