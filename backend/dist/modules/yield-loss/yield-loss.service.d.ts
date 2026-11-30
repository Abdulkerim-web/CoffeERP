import { PrismaService } from '../../prisma/prisma.service';
export declare class YieldLossService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getSummary(): Promise<{
        summary: {
            roasting: {
                jobs: number;
                totalInputKg: number;
                avgYieldPct: number;
                estimatedLossKg: number;
            };
            packaging: {
                jobs: number;
                plannedUnits: number;
                actualUnits: number;
                lossUnits: number;
                yieldPct: number;
            };
            overall: {
                totalProductionLossKg: number;
                lossValueEstETB: number;
            };
        };
        byMethod: Record<string, {
            count: number;
            avgYield: number;
            totalLossKg: number;
        }>;
        byRoastLevel: Record<string, {
            count: number;
            avgYield: number;
        }>;
        recentRoastingJobs: {
            createdAt: Date;
            coffee_origins: {
                name: string;
            };
            inventory_lots: {
                lotNo: string;
            };
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            jobNo: string;
            targetWeightKg: number;
        }[];
    }>;
    getTrend(): Promise<{
        month: string;
        roastingYield: number | null;
        lossKg: number;
    }[]>;
}
