import { PrismaService } from '../../prisma/prisma.service';
interface QueryPerformanceMetric {
    query: string;
    count: number;
    avgDuration: number;
    maxDuration: number;
    totalDuration: number;
}
interface IndexRecommendation {
    table: string;
    columns: string[];
    reason: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
}
interface PerformanceReport {
    timestamp: Date;
    slowQueries: QueryPerformanceMetric[];
    indexRecommendations: IndexRecommendation[];
    cacheOptimizations: string[];
    databaseOptimizations: string[];
    apiOptimizations: string[];
    score: number;
}
export declare class PerformanceService {
    private readonly prisma;
    private readonly logger;
    private readonly slowQueryThreshold;
    constructor(prisma: PrismaService);
    analyzeSlowQueries(): Promise<QueryPerformanceMetric[]>;
    recommendIndexes(): Promise<IndexRecommendation[]>;
    analyzeCachePerformance(): Promise<string[]>;
    analyzeDatabasePerformance(): Promise<string[]>;
    analyzeApiPerformance(): Promise<string[]>;
    generatePerformanceReport(): Promise<PerformanceReport>;
    private calculatePerformanceScore;
    getQueryOptimizations(): Promise<string[]>;
    getPerformanceTuningGuide(): Promise<string[]>;
    getResourceUtilization(): Promise<any>;
    detectN1Queries(): Promise<string[]>;
    dailyPerformanceAnalysis(): Promise<void>;
}
export {};
