import { PrismaService } from '../../prisma/prisma.service';
export interface DateRangeFilter {
    fromDate?: Date;
    toDate?: Date;
    customerId?: string;
}
export declare class ReportingService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    private buildDateRangeWhere;
    getSalesAnalytics(filter: DateRangeFilter): Promise<{
        totalRevenue: number;
        totalOrders: number;
        avgOrderValue: number;
        ordersByStatus: {
            draft: number;
            confirmed: number;
            inProduction: number;
            packed: number;
            delivered: number;
            cancelled: number;
        };
        topCustomers: {
            name: string;
            total: number;
        }[];
        topOrigins: {
            name: string;
            total: number;
        }[];
        period: {
            from: Date;
            to: Date;
        };
    }>;
    getInventoryAnalytics(): Promise<{
        totalStockKg: number;
        reservedKg: number;
        availableKg: number;
        totalLots: number;
        lowStockCount: number;
        lowStockItems: {
            lotNo: string;
            origin: string;
            warehouse: string;
            availableKg: number;
        }[];
        stockByOrigin: Record<string, number>;
        stockByWarehouse: Record<string, number>;
        stockByGrade: Record<string, number>;
    }>;
    getQualityAnalytics(filter: {
        fromDate?: Date;
        toDate?: Date;
    }): Promise<{
        totalInspections: number;
        passedCount: number;
        rejectedCount: number;
        pendingCount: number;
        passRate: string;
        avgDefects: string;
        gradeDistribution: Record<string, number>;
        period: {
            from: Date;
            to: Date;
        };
    }>;
    getFinancialAnalytics(filter: {
        fromDate?: Date;
        toDate?: Date;
    }): Promise<{
        totalRevenue: number;
        totalCollected: number;
        totalExpenses: number;
        netProfit: number;
        profitMargin: string;
        collectionRate: string;
        paymentStatus: {
            paid: number;
            unpaid: number;
            overdue: number;
        };
        period: {
            from: Date;
            to: Date;
        };
    }>;
    getRoastingAnalytics(filter: {
        fromDate?: Date;
        toDate?: Date;
    }): Promise<{
        totalJobs: number;
        completedJobs: number;
        failedJobs: number;
        totalBatches: number;
        completionRate: string;
        avgYieldPercent: string;
        period: {
            from: Date;
            to: Date;
        };
    }>;
    getDashboardData(dashboardId: string, filter?: {
        fromDate?: Date;
        toDate?: Date;
    }): Promise<{
        dashboardId: string;
        widgets: ({
            id: string;
            type: string;
            data: {
                totalRevenue: number;
                totalOrders: number;
                avgOrderValue: number;
                ordersByStatus: {
                    draft: number;
                    confirmed: number;
                    inProduction: number;
                    packed: number;
                    delivered: number;
                    cancelled: number;
                };
                topCustomers: {
                    name: string;
                    total: number;
                }[];
                topOrigins: {
                    name: string;
                    total: number;
                }[];
                period: {
                    from: Date;
                    to: Date;
                };
            };
        } | {
            id: string;
            type: string;
            data: {
                totalStockKg: number;
                reservedKg: number;
                availableKg: number;
                totalLots: number;
                lowStockCount: number;
                lowStockItems: {
                    lotNo: string;
                    origin: string;
                    warehouse: string;
                    availableKg: number;
                }[];
                stockByOrigin: Record<string, number>;
                stockByWarehouse: Record<string, number>;
                stockByGrade: Record<string, number>;
            };
        } | {
            id: string;
            type: string;
            data: {
                totalInspections: number;
                passedCount: number;
                rejectedCount: number;
                pendingCount: number;
                passRate: string;
                avgDefects: string;
                gradeDistribution: Record<string, number>;
                period: {
                    from: Date;
                    to: Date;
                };
            };
        } | {
            id: string;
            type: string;
            data: {
                totalRevenue: number;
                totalCollected: number;
                totalExpenses: number;
                netProfit: number;
                profitMargin: string;
                collectionRate: string;
                paymentStatus: {
                    paid: number;
                    unpaid: number;
                    overdue: number;
                };
                period: {
                    from: Date;
                    to: Date;
                };
            };
        } | {
            id: string;
            type: string;
            data: {
                totalJobs: number;
                completedJobs: number;
                failedJobs: number;
                totalBatches: number;
                completionRate: string;
                avgYieldPercent: string;
                period: {
                    from: Date;
                    to: Date;
                };
            };
        })[];
        lastUpdated: Date;
    }>;
    exportReportCsv(reportType: string, providedData?: Record<string, any>, filter?: {
        fromDate?: Date;
        toDate?: Date;
    }): Promise<string>;
    private aggregateTopCustomers;
    private aggregateTopOrigins;
    private groupWeightByOrigin;
    private groupWeightByWarehouse;
    private groupCountByGrade;
    private toCsv;
}
