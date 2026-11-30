import { MonitoringService } from './monitoring.service';
export declare class MonitoringController {
    private readonly monitoringService;
    constructor(monitoringService: MonitoringService);
    getCurrentMetrics(): Promise<any>;
    getMetricsHistory(minutes?: string): Promise<any>;
    getPerformanceSummary(hours?: string): Promise<any>;
    getErrorTrends(hours?: string): Promise<any>;
    getUserAnalytics(hours?: string): Promise<any>;
    getHealth(): Promise<{
        status: string;
        timestamp: string;
        uptime: number;
        checks: {
            database: string;
            cache: string;
            api: string;
        };
    }>;
}
