import { AuditService } from '../audit/audit.service';
import { DashboardQueryDto, ExportReportDto, ReportingFilterDto } from './dto/reporting.dto';
import { ReportingService } from './reporting.service';
export declare class ReportingController {
    private readonly reportingService;
    private readonly auditService;
    constructor(reportingService: ReportingService, auditService: AuditService);
    getSalesAnalytics(query: ReportingFilterDto): Promise<{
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
        message: string;
    }>;
    getInventoryAnalytics(): Promise<{
        success: boolean;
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
        message: string;
    }>;
    getQualityAnalytics(query: ReportingFilterDto): Promise<{
        success: boolean;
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
        message: string;
    }>;
    getFinancialAnalytics(query: ReportingFilterDto): Promise<{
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
    }>;
    getRoastingAnalytics(query: ReportingFilterDto): Promise<{
        success: boolean;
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
        message: string;
    }>;
    getDashboard(query: DashboardQueryDto): Promise<{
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
        };
        message: string;
    }>;
    exportReport(body: ExportReportDto, userId?: string): Promise<{
        success: boolean;
        data: {
            csv: string;
            filename: string;
        };
        message: string;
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
                exportType: string;
            }[];
        };
        message: string;
    }>;
}
