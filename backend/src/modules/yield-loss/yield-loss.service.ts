import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class YieldLossService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    // Pull yield data from all three production stages
    const [processing, roasting, packaging] = await Promise.all([
      this.prisma.processingBatch.findMany({
        where: { status: 'COMPLETED', outputWeightKg: { not: null } },
        select: { batchNo:true, method:true, inputWeightKg:true, outputWeightKg:true, yieldPercent:true, createdAt:true, completedAt:true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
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

    // Processing stats
    const procCompleted  = processing.length;
    const procTotalIn    = processing.reduce((s: number, b: any) => s + b.inputWeightKg, 0);
    const procTotalOut   = processing.reduce((s: number, b: any) => s + (b.outputWeightKg ?? 0), 0);
    const procLossKg     = procTotalIn - procTotalOut;
    const procAvgYield   = procCompleted > 0
      ? processing.filter((b: any) => b.yieldPercent).reduce((s: number, b: any) => s + (b.yieldPercent ?? 0), 0) / processing.filter((b: any) => b.yieldPercent).length
      : 0;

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

    // Method-wise breakdown for processing
    const byMethod: Record<string, { count:number; avgYield:number; totalLossKg:number }> = {};
    for (const b of processing) {
      if (!byMethod[b.method]) byMethod[b.method] = { count:0, avgYield:0, totalLossKg:0 };
      byMethod[b.method].count++;
      byMethod[b.method].avgYield += (b.yieldPercent ?? 0);
      byMethod[b.method].totalLossKg += b.inputWeightKg - (b.outputWeightKg ?? 0);
    }
    for (const m of Object.keys(byMethod)) {
      byMethod[m].avgYield = byMethod[m].avgYield / byMethod[m].count;
    }

    // Roast level breakdown
    const byRoastLevel: Record<string, { count:number; avgYield:number }> = {};
    for (const r of roasting) {
      if (!byRoastLevel[r.roastLevel]) byRoastLevel[r.roastLevel] = { count:0, avgYield:85 };
      byRoastLevel[r.roastLevel].count++;
    }

    return {
      summary: {
        processing: { batches: procCompleted, totalInputKg: procTotalIn, totalOutputKg: procTotalOut, lossKg: procLossKg, avgYieldPct: procAvgYield },
        roasting:   { jobs: roastCompleted,   totalInputKg: roastTotalIn,  avgYieldPct: roastAvgYield,  estimatedLossKg: roastLossKg },
        packaging:  { jobs: packaging.length, plannedUnits: packPlanned,   actualUnits: packActual,      lossUnits: packLossUnits, yieldPct: packYield },
        overall:    {
          totalProductionLossKg: procLossKg + roastLossKg,
          lossValueEstETB: (procLossKg + roastLossKg) * 450, // approx ETB 450/kg green coffee
        },
      },
      byMethod,
      byRoastLevel,
      recentProcessingBatches: processing.slice(0, 10),
      recentRoastingJobs: roasting.slice(0, 10),
    };
  }

  async getTrend() {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const [procBatches, roastJobs] = await Promise.all([
      this.prisma.processingBatch.findMany({
        where: { status: 'COMPLETED', createdAt: { gte: sixMonthsAgo } },
        select: { createdAt:true, inputWeightKg:true, outputWeightKg:true, yieldPercent:true, method:true },
      }),
      this.prisma.roastingJob.findMany({
        where: { status: 'COMPLETED', createdAt: { gte: sixMonthsAgo } },
        select: { createdAt:true, targetWeightKg:true },
      }),
    ]);

    // Group by month
    const monthMap: Record<string, { month:string; procYield:number[]; roastYield:number[]; lossKg:number }> = {};
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

    for (const b of procBatches) {
      const key = `${b.createdAt.getFullYear()}-${String(b.createdAt.getMonth()+1).padStart(2,'0')}`;
      if (!monthMap[key]) monthMap[key] = { month: months[b.createdAt.getMonth()], procYield:[], roastYield:[], lossKg:0 };
      if (b.yieldPercent) monthMap[key].procYield.push(b.yieldPercent);
      monthMap[key].lossKg += b.inputWeightKg - (b.outputWeightKg ?? 0);
    }
    for (const r of roastJobs) {
      const key = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth()+1).padStart(2,'0')}`;
      if (!monthMap[key]) monthMap[key] = { month: months[r.createdAt.getMonth()], procYield:[], roastYield:[], lossKg:0 };
      monthMap[key].roastYield.push(85); // Typical roasting yield
    }

    const trend = Object.entries(monthMap).sort(([a],[b])=>a.localeCompare(b)).map(([,v]) => ({
      month: v.month,
      processingYield: v.procYield.length ? v.procYield.reduce((a,b)=>a+b,0)/v.procYield.length : null,
      roastingYield:   v.roastYield.length ? v.roastYield.reduce((a,b)=>a+b,0)/v.roastYield.length : null,
      lossKg: v.lossKg,
    }));

    return trend;
  }
}
