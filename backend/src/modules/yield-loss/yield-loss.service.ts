import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class YieldLossService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    // PHASE 2C: Processing module deprecated - only track roasting and packaging yields
    // Pull yield data from active production stages
    const [roasting, packaging] = await Promise.all([
      // Processing queries REMOVED - see PHASE_2C_INVESTIGATION.md
      // const processing = [];  // DEPRECATED: 0 historical records, module disabled
      this.prisma.roastingJob.findMany({
        where: { status: 'COMPLETED' },
        select: { jobNo:true, roastLevel:true, targetWeightKg:true, createdAt:true,
                  coffee_origins: { select: { name:true } }, inventory_lots: { select: { lotNo:true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.packingJob.findMany({
        where: { status: { not: 'CANCELLED' } },
        select: { jobNo:true, quantity:true, totalWeightKg:true, status:true, createdAt:true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    // PHASE 2C: Processing stats removed - module deprecated
    // Processing represented green coffee processing methods (WASHED/NATURAL/HONEY)
    // which are characteristics of green coffee, not post-roasting production operations
    const processing: any[] = [];  // Empty - module deprecated
    const procCompleted = 0;
    const procTotalIn = 0;
    const procTotalOut = 0;
    const procLossKg = 0;
    const procAvgYield = 0;

    // Roasting stats  
    const roastCompleted = roasting.length;
    const roastAvgYield  = 85; // Typical roasting yield
    const roastTotalIn   = roasting.reduce((s: number, r: any) => s + r.targetWeightKg, 0);
    const roastLossKg    = roastTotalIn * ((100 - roastAvgYield) / 100);

    // Packaging stats
    const packCompleted  = packaging.filter((p: any) => p.quantity).length;
    const packPlanned    = packaging.reduce((s: number, p: any) => s + p.quantity, 0);
    const packActual     = packaging.reduce((s: number, p: any) => s + (p.quantity ?? 0), 0);
    const packYield      = packPlanned > 0 ? (packActual / packPlanned) * 100 : 0;
    const packLossUnits  = packPlanned - packActual;

    // Method-wise breakdown - DEPRECATED (processing module removed)
    // WASHED/NATURAL/HONEY are green coffee attributes, not production operations
    const byMethod: Record<string, { count:number; avgYield:number; totalLossKg:number }> = {};
    // Processing method breakdown removed - see PHASE_2C_INVESTIGATION.md

    // Roast level breakdown
    const byRoastLevel: Record<string, { count:number; avgYield:number }> = {};
    for (const r of roasting) {
      if (!byRoastLevel[r.roastLevel]) byRoastLevel[r.roastLevel] = { count:0, avgYield:85 };
      byRoastLevel[r.roastLevel].count++;
    }

    return {
      summary: {
        // processing: REMOVED - module deprecated in Phase 2C
        roasting:   { jobs: roastCompleted,   totalInputKg: roastTotalIn,  avgYieldPct: roastAvgYield,  estimatedLossKg: roastLossKg },
        packaging:  { jobs: packaging.length, plannedUnits: packPlanned,   actualUnits: packActual,      lossUnits: packLossUnits, yieldPct: packYield },
        overall:    {
          totalProductionLossKg: roastLossKg,  // Only roasting loss (processing deprecated)
          lossValueEstETB: roastLossKg * 450, // approx ETB 450/kg green coffee
        },
      },
      byMethod,  // Empty - processing deprecated
      byRoastLevel,
      // recentProcessingBatches: REMOVED - processing deprecated
      recentRoastingJobs: roasting.slice(0, 10),
    };
  }

  async getTrend() {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    // PHASE 2C: Processing queries removed - module deprecated
    const [roastJobs] = await Promise.all([
      // const procBatches = [];  // DEPRECATED
      this.prisma.roastingJob.findMany({
        where: { status: 'COMPLETED', createdAt: { gte: sixMonthsAgo } },
        select: { createdAt:true, targetWeightKg:true },
      }),
    ]);

    // PHASE 2C: Group by month - processing removed
    const monthMap: Record<string, { month:string; roastYield:number[]; lossKg:number }> = {};
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

    // Processing loop REMOVED - module deprecated
    const procBatches: any[] = [];  // Empty

    for (const r of roastJobs) {
      const key = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth()+1).padStart(2,'0')}`;
      if (!monthMap[key]) monthMap[key] = { month: months[r.createdAt.getMonth()], roastYield:[], lossKg:0 };
      monthMap[key].roastYield.push(85); // Typical roasting yield
    }

    const trend = Object.entries(monthMap).sort(([a],[b])=>a.localeCompare(b)).map(([,v]) => ({
      month: v.month,
      // processingYield: REMOVED - processing deprecated
      roastingYield:   v.roastYield.length ? v.roastYield.reduce((a,b)=>a+b,0)/v.roastYield.length : null,
      lossKg: v.lossKg,
    }));

    return trend;
  }
}
