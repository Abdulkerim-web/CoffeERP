import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FarmsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    // Use CoffeeOrigin as farm source (already in schema)
    const origins = await this.prisma.coffeeOrigin.findMany({
      include: {
        _count: { select: { inventory_lots: true, roasting_jobs: true } },
      },
      orderBy: { name: 'asc' },
    });
    // Get procurement linked to each origin
    const lots = await this.prisma.inventoryLot.findMany({
      where: { isActive: true },
      include: { coffee_origins: true },
    });
    return { origins, activeLots: lots.length, origins_with_stock: [...new Set(lots.map(l => l.originId))].length };
  }

  async getFarms() {
    // Return farm-like data from CoffeeOrigin + InventoryLot traceability
    const origins = await this.prisma.coffeeOrigin.findMany({
      include: {
        inventory_lots: {
          where: { isActive: true },
          select: { lotNo: true, availableWeightKg: true, type: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 3,
        },
        _count: { select: { inventory_lots: true, roasting_jobs: true } },
      },
    });
    // Enrich with mock GPS data per Ethiopian region
    const regionGPS: Record<string, { lat: number; lng: number; altitude: number; region: string }> = {
      'Yirgacheffe': { lat: 6.165,  lng: 38.202, altitude: 1800, region: 'SNNPR' },
      'Sidama':      { lat: 6.767,  lng: 38.419, altitude: 1700, region: 'Sidama' },
      'Guji':        { lat: 5.986,  lng: 38.561, altitude: 1900, region: 'Oromia' },
      'Jimma':       { lat: 7.674,  lng: 36.834, altitude: 1600, region: 'Oromia' },
      'Harrar':      { lat: 9.312,  lng: 42.118, altitude: 1900, region: 'Harari' },
      'Bench Maji':  { lat: 6.634,  lng: 35.550, altitude: 1500, region: 'SNNPR' },
      'Kaffa':       { lat: 7.300,  lng: 36.100, altitude: 1700, region: 'SNNPR' },
      'Limu':        { lat: 7.900,  lng: 36.700, altitude: 1600, region: 'Oromia' },
      'Bebeka':      { lat: 6.330,  lng: 35.680, altitude: 1200, region: 'SNNPR' },
      'Tepi':        { lat: 7.200,  lng: 35.420, altitude: 1300, region: 'SNNPR' },
    };
    return origins.map((o: any) => {
      const geo = regionGPS[o.name] ?? { lat: 8.0 + Math.random() * 2 - 1, lng: 38.0 + Math.random() * 4 - 2, altitude: 1500, region: 'Ethiopia' };
      return { ...o, ...geo, totalActiveLots: o._count.inventory_lots, roastingJobs: o._count.roasting_jobs };
    });
  }

  async getTraceability(lotId: string) {
    const lot = await this.prisma.inventoryLot.findUnique({
      where: { id: lotId },
      include: {
        coffee_origins: true,
        receiving_records: { include: { purchase_orders: { include: { suppliers: true } } } },
        // processing_batches_processing_batches_inventoryLotIdToinventory_lots: REMOVED - processing deprecated (Phase 2C)
        roasting_jobs: { orderBy: { createdAt: 'desc' }, take: 3, include: { coffee_origins: true } },
      },
    });
    return lot;
  }

  async getOriginStats() {
    const [origins, roastingByOrigin, lotsByOrigin] = await Promise.all([
      this.prisma.coffeeOrigin.findMany(),
      this.prisma.roastingJob.groupBy({ by: ['originId'], _count: { id: true }, _avg: { targetWeightKg: true } }),
      this.prisma.inventoryLot.groupBy({ by: ['originId'], _sum: { availableWeightKg: true }, where: { isActive: true } }),
    ]);
    return origins.map((o: any) => ({
      ...o,
      roastingJobs: roastingByOrigin.find((r: any) => r.originId === o.id)?._count.id ?? 0,
      avgYield:     roastingByOrigin.find((r: any) => r.originId === o.id)?._avg.targetWeightKg ?? 0,
      stockKg:      lotsByOrigin.find((l: any) => l.originId === o.id)?._sum.availableWeightKg ?? 0,
    }));
  }
}
