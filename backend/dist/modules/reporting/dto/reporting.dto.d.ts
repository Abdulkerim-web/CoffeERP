export declare class ReportingFilterDto {
    fromDate?: string;
    toDate?: string;
    customerId?: string;
}
export declare class DashboardQueryDto {
    dashboardId?: string;
    fromDate?: string;
    toDate?: string;
}
export declare class ExportReportDto {
    reportType: 'sales' | 'inventory' | 'quality' | 'financial' | 'roasting';
    data?: Record<string, unknown>;
    fromDate?: string;
    toDate?: string;
}
