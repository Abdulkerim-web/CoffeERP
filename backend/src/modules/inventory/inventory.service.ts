import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NOTIFICATION_THRESHOLDS } from '../notifications/notification-thresholds.config';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async findAllLots(query: PaginationDto & { type?: string; originId?: string; roastLevel?: any; warehouseId?: string }) {
    const { search } = query as any;
    const page = Math.max(1, Number((query as any).page) || 1);
    const limit = Math.max(1, Number((query as any).limit) || 20);
    const skip = (page - 1) * limit;
    const where: any = {};
    if (search) where.lotNo = { contains: search, mode: 'insensitive' };
    if (query.type) where.type = query.type;
    if (query.originId) where.originId = query.originId;
    if (query.roastLevel) where.roastLevel = query.roastLevel;
    if (query.warehouseId) where.warehouseId = query.warehouseId;

    const [data, total] = await Promise.all([
      this.prisma.inventoryLot.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          coffee_origins: true,
          warehouses: true,
          receiving_records: {
            select: {
              id: true,
              grnNo: true,
              status: true,
              receivedDate: true,
              confirmedAt: true,
              suppliers: { select: { id: true, name: true } },
              purchase_orders: { select: { id: true, orderNo: true, agreedPricePerKg: true } },
              quality_inspections: { select: { inspectionNo: true, result: true, grade: true } },
            },
          },
          roasting_batch_output: {
            select: {
              id: true,
              batchNo: true,
              roastLevel: true,
              greenInputKg: true,
              roastedOutputKg: true,
              yieldPercent: true,
            },
          },
          grinding_output: {
            select: {
              id: true,
              jobNo: true,
              grindSize: true,
              actualInputKg: true,
              actualOutputKg: true,
              yieldPercent: true,
            },
          },
        },
      }),
      this.prisma.inventoryLot.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOneLot(id: string) {
    const lot = await this.prisma.inventoryLot.findUnique({
      where: { id },
      include: {
        coffee_origins: true,
        warehouses: true,
        roasting_batch_output: {
          include: {
            roasting_jobs: {
              include: {
                coffee_origins: true,
              },
            },
          },
        },
        grinding_output: {
          include: {
            coffee_origins: true,
            machines: true,
            users: { select: { id: true, name: true, email: true } },
          },
        },
        inventory_ledger: {
          orderBy: { createdAt: 'desc' },
        },
        receiving_records: {
          include: {
            suppliers: { select: { id: true, name: true, supplierId: true } },
            purchase_orders: { select: { id: true, orderNo: true } },
          },
        },
      },
    });
    if (!lot) throw new NotFoundException('Lot not found');
    return lot;
  }

  async adjustStock(id: string, adjustment: number, reason: string) {
    const lot = await this.findOneLot(id);
    const oldWeight = Number(lot.availableWeightKg || 0);
    const newWeight = oldWeight + adjustment;
    if (newWeight < 0) throw new BadRequestException('Stock cannot go below zero');

    const updated = await this.prisma.inventoryLot.update({
      where: { id },
      data: { availableWeightKg: newWeight },
    });

    const lowStockThreshold = NOTIFICATION_THRESHOLDS.LOW_STOCK_KG;
    const lossThreshold = NOTIFICATION_THRESHOLDS.SIGNIFICANT_STOCK_LOSS_KG;
    const originName = (lot as any).coffee_origins?.name || 'Coffee Lot';

    // Alert recovery: when stock recovers above threshold, resolve prior unread low/zero stock alerts
    if (newWeight > lowStockThreshold && oldWeight <= lowStockThreshold) {
      await this.notificationsService?.resolveActionableNotifications('InventoryLot', lot.id);
    } else if (newWeight <= 0 && oldWeight > 0) {
      await this.notificationsService?.notifyManagersEvent({
        type: 'STOCK_ALERT',
        priority: 'CRITICAL',
        actionRequired: true,
        category: 'INVENTORY',
        dedupeKey: `zero-stock-${lot.id}`,
        title: `Zero Stock Alert — ${lot.lotNo}`,
        message: `${originName} lot ${lot.lotNo} reached 0 kg available stock after adjustment (${adjustment} kg). Reason: ${reason || 'Manual adjustment'}.`,
        entityType: 'InventoryLot',
        entityId: lot.id,
      });
    } else if (newWeight > 0 && newWeight <= lowStockThreshold && oldWeight > lowStockThreshold) {
      await this.notificationsService?.notifyManagersEvent({
        type: 'STOCK_ALERT',
        priority: 'HIGH',
        actionRequired: true,
        category: 'INVENTORY',
        dedupeKey: `low-stock-${lot.id}`,
        title: `Low Stock Alert — ${lot.lotNo}`,
        message: `${originName} lot ${lot.lotNo} dropped to ${newWeight} kg available stock (threshold: ${lowStockThreshold} kg). Reason: ${reason || 'Manual adjustment'}.`,
        entityType: 'InventoryLot',
        entityId: lot.id,
      });
    } else if (adjustment < 0 && (Math.abs(adjustment) >= lossThreshold || /loss|damage|spoil|waste|defect/i.test(reason || ''))) {
      await this.notificationsService?.notifyManagersEvent({
        type: 'STOCK_ALERT',
        priority: 'HIGH',
        actionRequired: true,
        category: 'INVENTORY',
        dedupeKey: `stock-adj-${lot.id}-${Date.now()}`,
        title: `Significant Stock Loss / Reduction — ${lot.lotNo}`,
        message: `${Math.abs(adjustment)} kg deducted from ${originName} lot ${lot.lotNo} (Remaining: ${newWeight} kg). Reason: ${reason || 'Stock adjustment'}.`,
        entityType: 'InventoryLot',
        entityId: lot.id,
      });
    }

    return updated;
  }

  async getSummary() {
    const allLots = await this.prisma.inventoryLot.findMany({
      where: { isActive: true },
      include: {
        coffee_origins: true,
        warehouses: true,
        receiving_records: {
          select: {
            id: true,
            grnNo: true,
            status: true,
            receivedDate: true,
            confirmedAt: true,
            suppliers: { select: { id: true, name: true } },
            purchase_orders: { select: { id: true, orderNo: true, agreedPricePerKg: true } },
            quality_inspections: { select: { inspectionNo: true, result: true, grade: true } },
          },
        },
        roasting_batch_output: {
          select: { id: true, batchNo: true, roastLevel: true, yieldPercent: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Authoritative separation: only permanently ACCEPTED (or standalone) lots count as available inventory
    const lots = allLots.filter(
      (l: any) => !l.receivingRecordId || l.receiving_records?.status === 'ACCEPTED',
    );
    const holdingLots = allLots.filter(
      (l: any) => l.receivingRecordId && l.receiving_records?.status !== 'ACCEPTED',
    );

    const totalGreenKg = Number(
      lots.filter((l: any) => l.type === 'GREEN').reduce((s: number, l: any) => s + l.availableWeightKg, 0).toFixed(2),
    );
    const totalRoastedKg = Number(
      lots.filter((l: any) => l.type === 'ROASTED').reduce((s: number, l: any) => s + l.availableWeightKg, 0).toFixed(2),
    );
    const totalGroundKg = Number(
      lots.filter((l: any) => l.type === 'GROUND').reduce((s: number, l: any) => s + l.availableWeightKg, 0).toFixed(2),
    );
    const totalReservedKg = Number(
      lots.reduce((s: number, l: any) => s + (l.reservedWeightKg || 0), 0).toFixed(2),
    );
    const totalValuationETB = Number(
      lots.reduce((s: number, l: any) => {
        const unitCost = l.pricePerKg ?? l.receiving_records?.purchase_orders?.agreedPricePerKg ?? 0;
        return s + l.availableWeightKg * unitCost;
      }, 0).toFixed(2),
    );
    const warehouseCount = new Set(lots.map((l: any) => l.warehouseId).filter(Boolean)).size;
    const lowStock = lots.filter((l: any) => l.availableWeightKg > 0 && l.availableWeightKg < 500);

    return {
      totalGreenKg,
      totalRoastedKg,
      totalGroundKg,
      totalReservedKg,
      totalValuationETB,
      warehouseCount,
      totalLots: lots.length,
      holdingLotsCount: holdingLots.length,
      lowStockAlerts: lowStock.length,
      lots,
      holdingLots,
      lowStock,
    };
  }


  async createLot(data: any) {
    const count = await this.prisma.inventoryLot.count();
    const lotNo = data.lotNo || `LOT-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    const totalWeightKg = Number(data.totalWeightKg);
    return this.prisma.inventoryLot.create({
      data: {
        lotNo,
        originId: data.originId,
        warehouseId: data.warehouseId,
        type: data.type || 'GREEN',
        totalWeightKg,
        availableWeightKg: totalWeightKg,
        pricePerKg: data.pricePerKg ? Number(data.pricePerKg) : null,
        harvestYear: data.harvestYear ? Number(data.harvestYear) : null,
        grade: data.grade || null,
        processingMethod: data.processingMethod || null,
        notes: data.notes || null,
      },
      include: { coffee_origins: true, warehouses: true },
    });
  }

  async getWarehouses() { return this.prisma.warehouse.findMany({ orderBy: { name: 'asc' } }); }
  async getOrigins() { return this.prisma.coffeeOrigin.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }); }

  /**
   * RESERVE STOCK MANAGEMENT SYSTEM
   * Intelligent monitoring and replenishment recommendations
   */

  /**
   * Get comprehensive reserve stock status with intelligent analytics.
   * Tracks the 20 kg finished roasted reserve target per preferred origin
   * (Jimma, Guji, Bench Maji, Harar, Yirgacheffe) plus any explicit ReserveStockTarget overrides.
   */
  async getReserveStockStatus() {
    const [preferredOrigins, targets, roastedInventory, yieldStandards] = await Promise.all([
      this.prisma.coffeeOrigin.findMany({
        where: { isActive: true, isPreferredReserve: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.reserveStockTarget.findMany({
        where: { isActive: true },
        include: { coffee_origins: true },
        orderBy: [
          { coffee_origins: { name: 'asc' } },
          { roastLevel: 'asc' },
        ],
      }),
      this.prisma.inventoryLot.findMany({
        where: {
          type: { in: ['ROASTED', 'PACKED'] },
          isActive: true,
          availableWeightKg: { gt: 0 },
          OR: [
            { type: { not: 'ROASTED' } },
            { custodyStatus: 'ACCEPTED_BY_STOREKEEPER' },
          ],
        },
        include: { coffee_origins: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.roastYieldStandard.findMany({ where: { isActive: true } }),
    ]);

    const defaultYieldPct =
      yieldStandards.find((y) => y.roastLevel === 'MEDIUM')?.expectedYieldPct ?? 85;

    // Build origin-based status report for the 5 preferred origins (primary business rule)
    const originTargets = preferredOrigins.map((origin) => {
      const targetKg = origin.reserveTargetKg > 0 ? origin.reserveTargetKg : 20;
      const matchingLots = roastedInventory.filter((lot) => lot.originId === origin.id);
      const currentStock = Number(
        matchingLots.reduce((sum, lot) => sum + Number(lot.availableWeightKg || 0), 0).toFixed(2),
      );
      const shortfall = Math.max(0, Number((targetKg - currentStock).toFixed(2)));
      const expectedGreenInputKg =
        shortfall > 0 ? Number((shortfall / (defaultYieldPct / 100)).toFixed(2)) : 0;
      const surplusRatio = targetKg > 0 ? currentStock / targetKg : 1;
      const healthScore = Math.min(100, (currentStock / (targetKg || 1)) * 100);

      let status: 'CRITICAL' | 'LOW' | 'WARNING' | 'OK' | 'HEALTHY' | 'SURPLUS';
      let priority: 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';

      if (currentStock === 0) {
        status = 'CRITICAL';
        priority = 'URGENT';
      } else if (currentStock < targetKg * 0.3) {
        status = 'CRITICAL';
        priority = 'URGENT';
      } else if (currentStock < targetKg * 0.5) {
        status = 'LOW';
        priority = 'HIGH';
      } else if (currentStock < targetKg * 0.8) {
        status = 'WARNING';
        priority = 'MEDIUM';
      } else if (currentStock < targetKg) {
        status = 'OK';
        priority = 'LOW';
      } else if (currentStock < targetKg * 1.5) {
        status = 'HEALTHY';
        priority = 'NONE';
      } else {
        status = 'SURPLUS';
        priority = 'NONE';
      }

      const lotsWithAge = matchingLots
        .map((lot) => ({
          ...lot,
          ageInDays: Math.floor((Date.now() - new Date(lot.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
        }))
        .sort((a, b) => b.ageInDays - a.ageInDays);

      return {
        targetId: origin.id,
        origin: origin.name,
        originId: origin.id,
        roastLevel: 'ALL_ROASTS',
        targetKg,
        currentStock,
        shortfall,
        expectedYieldPct: defaultYieldPct,
        expectedGreenInputKg,
        surplusRatio: parseFloat(surplusRatio.toFixed(2)),
        status,
        priority,
        healthScore: parseFloat(healthScore.toFixed(1)),
        lotCount: matchingLots.length,
        lots: lotsWithAge.map((lot) => ({
          lotNo: lot.lotNo,
          type: lot.type,
          roastLevel: lot.roastLevel,
          productForm: lot.productForm,
          available: lot.availableWeightKg,
          ageInDays: lot.ageInDays,
          grade: lot.grade,
        })),
        needsReplenishment: shortfall > 0,
        recommendedAction: this.getRecommendedAction(status, shortfall, targetKg),
      };
    });

    const statusReport = originTargets;

    // Overall system health
    const criticalCount = statusReport.filter((r) => r.status === 'CRITICAL').length;
    const lowCount = statusReport.filter((r) => r.status === 'LOW').length;
    const warningCount = statusReport.filter((r) => r.status === 'WARNING').length;
    const healthyCount = statusReport.filter((r) => r.status === 'HEALTHY' || r.status === 'SURPLUS').length;
    const avgHealthScore = statusReport.length
      ? statusReport.reduce((sum, r) => sum + r.healthScore, 0) / statusReport.length
      : 100;

    return {
      summary: {
        totalTargets: statusReport.length,
        criticalCount,
        lowCount,
        warningCount,
        healthyCount,
        overallHealthScore: parseFloat(avgHealthScore.toFixed(1)),
        systemStatus: criticalCount > 0 ? 'CRITICAL' : lowCount > 0 ? 'NEEDS_ATTENTION' : warningCount > 0 ? 'WARNING' : 'HEALTHY',
      },
      targets: statusReport,
      customTargetsCount: targets.length,
      timestamp: new Date(),
    };
  }

  /**
   * Get intelligent replenishment recommendations
   * Uses predictive analytics and FIFO principles
   */
  async getReplenishmentRecommendations() {
    const status = await this.getReserveStockStatus();
    
    // Filter to items needing replenishment
    const needsReplenishment = status.targets.filter(
      t => t.status === 'CRITICAL' || t.status === 'LOW' || t.status === 'WARNING'
    );

    if (needsReplenishment.length === 0) {
      return {
        message: 'All reserve stock levels are healthy. No replenishment needed at this time.',
        recommendations: [],
        healthyTargets: status.targets.length,
      };
    }

    // Generate intelligent recommendations
    const recommendations = await Promise.all(
      needsReplenishment.map(async (target) => {
        // Check available GREEN coffee for this origin
        const greenInventory = await this.prisma.inventoryLot.findMany({
          where: {
            originId: target.originId,
            type: 'GREEN',
            isActive: true,
            availableWeightKg: { gt: 0 },
          },
          orderBy: { createdAt: 'asc' }, // FIFO
        });

        const totalGreenAvailable = greenInventory.reduce((sum, lot) => sum + lot.availableWeightKg, 0);

        // Calculate roasting requirement (accounting for yield)
        const roastLevelYields: Record<string, number> = {
          LIGHT: 0.87,
          MEDIUM: 0.85,
          MEDIUM_DARK: 0.83,
          DARK: 0.80,
        };

        const expectedYield =
          target.expectedYieldPct && target.expectedYieldPct > 0
            ? target.expectedYieldPct / 100
            : roastLevelYields[target.roastLevel] || 0.85;
        const greenNeeded = target.shortfall / expectedYield;
        const canFulfill = totalGreenAvailable >= greenNeeded;

        // FIFO lot allocation suggestion
        let allocatedLots: any[] = [];
        let remainingNeed = greenNeeded;
        
        for (const lot of greenInventory) {
          if (remainingNeed <= 0) break;
          
          const allocateQty = Math.min(lot.availableWeightKg, remainingNeed);
          allocatedLots.push({
            lotNo: lot.lotNo,
            allocateQty: parseFloat(allocateQty.toFixed(2)),
            available: lot.availableWeightKg,
            ageInDays: Math.floor((Date.now() - new Date(lot.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
          });
          
          remainingNeed -= allocateQty;
        }

        // Time-to-critical estimation (if low stock is being consumed)
        const estimatedDaysToDepletion = target.currentStock > 0 
          ? Math.floor(target.currentStock / (target.targetKg * 0.1)) // Assume 10% daily consumption
          : 0;

        return {
          origin: target.origin,
          roastLevel: target.roastLevel,
          priority: target.priority,
          currentStock: target.currentStock,
          targetStock: target.targetKg,
          shortfall: target.shortfall,
          greenCoffeeNeeded: parseFloat(greenNeeded.toFixed(2)),
          greenCoffeeAvailable: parseFloat(totalGreenAvailable.toFixed(2)),
          canFulfill,
          expectedYield: `${(expectedYield * 100).toFixed(0)}%`,
          estimatedDaysToDepletion,
          urgency: estimatedDaysToDepletion <= 2 ? 'IMMEDIATE' : estimatedDaysToDepletion <= 5 ? 'SOON' : 'PLANNED',
          allocatedLots,
          action: canFulfill 
            ? `Roast ${greenNeeded.toFixed(1)}kg of ${target.origin} to ${target.roastLevel} level`
            : `BLOCKED: Only ${totalGreenAvailable.toFixed(1)}kg green coffee available. Need ${greenNeeded.toFixed(1)}kg. Purchase required.`,
          suggestedBatchSize: this.calculateOptimalBatchSize(greenNeeded),
        };
      })
    );

    // Sort by priority and urgency
    const priorityOrder = { URGENT: 1, HIGH: 2, MEDIUM: 3, LOW: 4, NONE: 5 };
    recommendations.sort((a, b) => {
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      return a.estimatedDaysToDepletion - b.estimatedDaysToDepletion;
    });

    return {
      summary: {
        totalRecommendations: recommendations.length,
        urgentCount: recommendations.filter(r => r.priority === 'URGENT').length,
        fulfillableCount: recommendations.filter(r => r.canFulfill).length,
        blockedCount: recommendations.filter(r => !r.canFulfill).length,
      },
      recommendations,
      generatedAt: new Date(),
    };
  }

  /**
   * Allocate inventory using FIFO for a specific origin and roast level
   */
  async allocateInventoryFIFO(originId: string, roastLevel: string, quantityKg: number) {
    const lots = await this.prisma.inventoryLot.findMany({
      where: {
        originId,
        roastLevel: roastLevel as any,
        type: 'ROASTED',
        isActive: true,
        availableWeightKg: { gt: 0 },
      },
      orderBy: { createdAt: 'asc' }, // FIFO: oldest first
      include: {
        coffee_origins: true,
      },
    });

    let remaining = quantityKg;
    const allocations: any[] = [];

    for (const lot of lots) {
      if (remaining <= 0) break;

      const allocate = Math.min(lot.availableWeightKg, remaining);
      allocations.push({
        lotId: lot.id,
        lotNo: lot.lotNo,
        allocated: allocate,
        ageInDays: Math.floor((Date.now() - new Date(lot.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
        grade: lot.grade,
      });

      remaining -= allocate;
    }

    return {
      requested: quantityKg,
      allocated: quantityKg - remaining,
      shortfall: remaining,
      fullyAllocated: remaining === 0,
      allocations,
    };
  }

  /**
   * Helper: Get recommended action based on status
   */
  private getRecommendedAction(status: string, shortfall: number, target: number): string {
    switch (status) {
      case 'CRITICAL':
        return `🚨 URGENT: Replenish ${shortfall.toFixed(1)}kg immediately (0-30% of target)`;
      case 'LOW':
        return `⚠️ HIGH PRIORITY: Replenish ${shortfall.toFixed(1)}kg soon (30-50% of target)`;
      case 'WARNING':
        return `⚡ Plan replenishment of ${shortfall.toFixed(1)}kg (50-80% of target)`;
      case 'OK':
        return `✓ Monitor - ${shortfall.toFixed(1)}kg below target (80-100% of target)`;
      case 'HEALTHY':
        return `✅ Stock level healthy (100-150% of target)`;
      case 'SURPLUS':
        return `📦 Surplus stock - consider reducing production (>150% of target)`;
      default:
        return 'Monitor stock levels';
    }
  }

  /**
   * Helper: Calculate optimal batch size for roasting
   */
  private calculateOptimalBatchSize(requiredKg: number): string {
    // Standard batch sizes: 50kg, 100kg, 150kg, 200kg
    const standardSizes = [50, 100, 150, 200];
    
    // Find optimal size (prefer slightly over to avoid multiple batches)
    for (const size of standardSizes) {
      if (size >= requiredKg) {
        return `${size}kg (single batch)`;
      }
    }

    // For larger quantities, suggest multiple batches
    const batches = Math.ceil(requiredKg / 200);
    return `${batches} × 200kg batches (${batches * 200}kg total)`;
  }

  /**
   * Manage reserve stock targets (CRUD operations)
   */
  async getReserveTargets() {
    return this.prisma.reserveStockTarget.findMany({
      where: { isActive: true },
      include: { coffee_origins: true },
      orderBy: [
        { coffee_origins: { name: 'asc' } },
        { roastLevel: 'asc' },
      ],
    });
  }

  async updateReserveTarget(id: string, targetKg: number, description?: string) {
    if (targetKg < 0) {
      throw new BadRequestException('Target quantity cannot be negative');
    }

    return this.prisma.reserveStockTarget.update({
      where: { id },
      data: {
        targetKg,
        ...(description && { description }),
      },
      include: { coffee_origins: true },
    });
  }

  async createReserveTarget(originId: string, roastLevel: string, targetKg: number, description?: string) {
    // Check if target already exists
    const existing = await this.prisma.reserveStockTarget.findUnique({
      where: {
        originId_roastLevel: {
          originId,
          roastLevel: roastLevel as any,
        },
      },
    });

    if (existing) {
      throw new BadRequestException(
        `Reserve target already exists for this origin and roast level. Use update instead.`
      );
    }

    return this.prisma.reserveStockTarget.create({
      data: {
        originId,
        roastLevel: roastLevel as any,
        targetKg,
        description,
      },
      include: { coffee_origins: true },
    });
  }
}