import { PerformanceService } from './performance.service';
export declare class PerformanceController {
    private readonly performanceService;
    constructor(performanceService: PerformanceService);
    getPerformanceReport(): Promise<any>;
    getSlowQueries(): Promise<any>;
    getIndexRecommendations(): Promise<any>;
    getCacheAnalysis(): Promise<any>;
    getDatabaseAnalysis(): Promise<any>;
    getApiAnalysis(): Promise<any>;
    getQueryOptimizations(): Promise<any>;
    getN1Detection(): Promise<any>;
    getPerformanceTuningGuide(): Promise<any>;
    getResourceUtilization(): Promise<any>;
}
