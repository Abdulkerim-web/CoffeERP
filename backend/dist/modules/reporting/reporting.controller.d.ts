import { ReportingService } from './reporting.service';
import { AuditService } from '../audit/audit.service';
export declare class ReportingController {
    private readonly reportingService;
    private readonly auditService;
    private readonly logger;
    constructor(reportingService: ReportingService, auditService: AuditService);
    getSalesAnalytics(fromDate?: string, toDate?: string, customerId?: string, user?: any): Promise<{
        success: boolean;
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
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getInventoryAnalytics(user?: any): Promise<{
        success: boolean;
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
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getQualityAnalytics(fromDate?: string, toDate?: string, user?: any): Promise<{
        success: boolean;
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
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getFinancialAnalytics(fromDate?: string, toDate?: string, user?: any): Promise<{
        success: boolean;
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
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getRoastingAnalytics(fromDate?: string, toDate?: string, user?: any): Promise<{
        success: boolean;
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
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getDashboard(dashboardId?: string, user?: any): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    exportReport(body: {
        reportType: string;
        data: any;
    }, user?: any): Promise<{
        success: boolean;
        data: {
            csv: string;
            filename: string;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getDashboardConfig(): Promise<{
        success: boolean;
        data: {
            availableWidgets: {
                id: string;
                name: string;
                icon: string;
                dataSource: string;
            }[];
            defaultLayout: string[];
            refreshInterval: number;
        };
        message: string;
    }>;
    getReportTemplates(): Promise<{
        success: boolean;
        data: {
            templates: {
                id: string;
                name: string;
                description: string;
                fields: string[];
            }[];
        };
        message: string;
    }>;
}
