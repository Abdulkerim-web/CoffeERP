import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllLots(query: PaginationDto & { type?: string; originId?: string; roastLevel?: any; warehouseId?: string }) {
    const { page = 1, limit = 20, search } = query;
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
    const newWeight = lot.availableWeightKg + adjustment;
    if (newWeight < 0) throw new BadRequestException('Stock cannot go below zero');
    return this.prisma.inventoryLot.update({ where: { id }, data: { availableWeightKg: newWeight } });
  }

  async getSummary() {
    const lots = await this.prisma.inventoryLot.findMany({
      where: { isActive: true },
      include: { coffee_origins: true, warehouses: true },
      orderBy: { availableWeightKg: 'desc' },
    });
    const totalGreenKg = lots.filter((l: any) => l.type === 'GREEN').reduce((s: number, l: any) => s + l.availableWeightKg, 0);
    const totalRoastedKg = lots.filter((l: any) => l.type === 'ROASTED').reduce((s: number, l: any) => s + l.availableWeightKg, 0);
    const totalGroundKg = lots.filter((l: any) => l.type === 'GROUND').reduce((s: number, l: any) => s + l.availableWeightKg, 0);
    const lowStock = lots.filter((l: any) => l.availableWeightKg < 500);
    return {
      totalGreenKg,
      totalRoastedKg,
      totalGroundKg,
      totalLots: lots.length,
      lowStockAlerts: lowStock.length,
      lots,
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
   * Get comprehensive reserve stock status with intelligent analytics
   * Shows current levels vs targets across all origin×roast-level combinations
   */
  async getReserveStockStatus() {
    // Get all active reserve stock targets
    const targets = await this.prisma.reserveStockTarget.findMany({
      where: { isActive: true },
      include: {
        coffee_origins: true,
      },
      orderBy: [
        { coffee_origins: { name: 'asc' } },
        { roastLevel: 'asc' },
      ],
    });

    // Get current ROASTED inventory levels grouped by origin and roast level
    const roastedInventory = await this.prisma.inventoryLot.findMany({
      where: {
        type: 'ROASTED',
        isActive: true,
      },
      include: {
        coffee_origins: true,
      },
    });

    // Build intelligent status report
    const statusReport = targets.map(target => {
      // Calculate current stock for this origin×roast-level combination
      const matchingLots = roastedInventory.filter(
        lot => lot.originId === target.originId && lot.roastLevel === target.roastLevel
      );

      const currentStock = matchingLots.reduce((sum, lot) => sum + lot.availableWeightKg, 0);
      const shortfall = Math.max(0, target.targetKg - currentStock);
      const surplusRatio = currentStock / target.targetKg;
      
      // Intelligent health scoring (0-100)
      let healthScore = Math.min(100, (currentStock / target.targetKg) * 100);
      
      // Status determination with thresholds
      let status: 'CRITICAL' | 'LOW' | 'WARNING' | 'OK' | 'HEALTHY' | 'SURPLUS';
      let priority: 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';
      
      if (currentStock === 0) {
        status = 'CRITICAL';
        priority = 'URGENT';
      } else if (currentStock < target.targetKg * 0.3) {
        status = 'CRITICAL';
        priority = 'URGENT';
      } else if (currentStock < target.targetKg * 0.5) {
        status = 'LOW';
        priority = 'HIGH';
      } else if (currentStock < target.targetKg * 0.8) {
        status = 'WARNING';
        priority = 'MEDIUM';
      } else if (currentStock < target.targetKg) {
        status = 'OK';
        priority = 'LOW';
      } else if (currentStock < target.targetKg * 1.5) {
        status = 'HEALTHY';
        priority = 'NONE';
      } else {
        status = 'SURPLUS';
        priority = 'NONE';
      }

      // FIFO lot allocation (oldest first)
      const lotsWithAge = matchingLots.map(lot => ({
        ...lot,
        ageInDays: Math.floor((Date.now() - new Date(lot.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
      })).sort((a, b) => b.ageInDays - a.ageInDays); // Descending: highest age (oldest) first

      return {
        targetId: target.id,
        origin: target.coffee_origins.name,
        originId: target.originId,
        roastLevel: target.roastLevel,
        targetKg: target.targetKg,
        currentStock,
        shortfall,
        surplusRatio: parseFloat(surplusRatio.toFixed(2)),
        status,
        priority,
        healthScore: parseFloat(healthScore.toFixed(1)),
        lotCount: matchingLots.length,
        lots: lotsWithAge.map(lot => ({
          lotNo: lot.lotNo,
          available: lot.availableWeightKg,
          ageInDays: lot.ageInDays,
          grade: lot.grade,
        })),
        needsReplenishment: shortfall > 0,
        recommendedAction: this.getRecommendedAction(status, shortfall, target.targetKg),
      };
    });

    // Overall system health
    const criticalCount = statusReport.filter(r => r.status === 'CRITICAL').length;
    const lowCount = statusReport.filter(r => r.status === 'LOW').length;
    const warningCount = statusReport.filter(r => r.status === 'WARNING').length;
    const healthyCount = statusReport.filter(r => r.status === 'HEALTHY' || r.status === 'SURPLUS').length;
    const avgHealthScore = statusReport.reduce((sum, r) => sum + r.healthScore, 0) / statusReport.length;

    return {
      summary: {
        totalTargets: targets.length,
        criticalCount,
        lowCount,
        warningCount,
        healthyCount,
        overallHealthScore: parseFloat(avgHealthScore.toFixed(1)),
        systemStatus: criticalCount > 0 ? 'CRITICAL' : lowCount > 0 ? 'NEEDS_ATTENTION' : warningCount > 0 ? 'WARNING' : 'HEALTHY',
      },
      targets: statusReport,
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
        const roastLevelYields = {
          LIGHT: 0.88,
          MEDIUM: 0.86,
          MEDIUM_DARK: 0.84,
          DARK: 0.82,
        };

        const expectedYield = roastLevelYields[target.roastLevel] || 0.85;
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