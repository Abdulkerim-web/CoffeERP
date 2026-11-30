import { PrismaService } from '../../prisma/prisma.service';
export declare class ReportingService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    getSalesAnalytics(filter: {
        fromDate?: Date;
        toDate?: Date;
        customerId?: string;
        originId?: string;
    }): Promise<{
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
        topCustomers: any[];
        topOrigins: any[];
        period: {
            from: Date;
            to: Date;
        };
    }>;
    getInventoryAnalytics(): Promise<{
        totalStockKg: number;
        reservedKg: number;
        availableKg: number;
        lowStockCount: number;
        lowStockItems: {
            lotNo: any;
            origin: any;
            warehouse: any;
            availableKg: any;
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
        completionRate: string;
        avgYieldPercent: string;
        period: {
            from: Date;
            to: Date;
        };
    }>;
    getDashboardData(dashboardId: string): Promise<{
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
                topCustomers: any[];
                topOrigins: any[];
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
                lowStockCount: number;
                lowStockItems: {
                    lotNo: any;
                    origin: any;
                    warehouse: any;
                    availableKg: any;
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
    exportReportCsv(reportType: string, data: any): Promise<string>;
    private _getTopItems;
    private _getTopOrigins;
    private _groupByOrigin;
    private _groupByWarehouse;
    private _groupByGrade;
    private _generateSalesCsv;
    private _generateInventoryCsv;
    private _generateQualityCsv;
}
