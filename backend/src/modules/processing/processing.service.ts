/**
 * @deprecated PHASE 2C DEPRECATION NOTICE
 * 
 * This module is DEPRECATED and will not be used in production operations.
 * 
 * REASON FOR DEPRECATION:
 * ProcessingBatch implements a post-roasting transformation (ROASTED → PROCESSED)
 * using green coffee processing terminology (WASHED, NATURAL, HONEY). This is a
 * fundamental architectural misalignment with the business workflow.
 * 
 * CONFIRMED ENTERPRISE WORKFLOW:
 * GREEN → ROASTING → ROASTED WHOLE BEANS → GRINDING WHEN ORDERED → PACKAGING → FINISHED GOODS
 * 
 * ProcessingMethod values (WASHED, NATURAL, HONEY) describe how coffee cherries are
 * processed into green coffee at the farm/mill level (pre-roasting), NOT post-roasting
 * production operations.
 * 
 * DEPRECATION STATUS:
 * - API routes: DISABLED (removed from app.module.ts)
 * - Frontend UI: REMOVED from navigation
 * - Database schema: PRESERVED (no historical data to migrate)
 * - Future: Proper GrindingBatch module will be implemented in Phase 3+
 * 
 * INVESTIGATION REPORT: See PHASE_2C_INVESTIGATION.md
 * DEPRECATION DATE: Phase 2C implementation
 * PRODUCTION IMPACT: NONE (0 historical records, 0 PROCESSED lots)
 * 
 * DO NOT USE THIS MODULE FOR NEW DEVELOPMENT.
 */
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class ProcessingService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.processingBatch.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { inventory_lots_processing_batches_inventoryLotIdToinventory_lots: { include: { coffee_origins: true } } },
      }),
      this.prisma.processingBatch.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async create(data: any) {
    const count = await this.prisma.processingBatch.count();
    const batchNo = `PB-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.processingBatch.create({
      data: { batchNo, ...data },
      include: { inventory_lots_processing_batches_inventoryLotIdToinventory_lots: { include: { coffee_origins: true } } },
    });
  }

  async updateStatus(id: string, status: string, outputWeightKg?: number) {
    const b = await this.prisma.processingBatch.findUnique({ where: { id } });
    if (!b) throw new NotFoundException('Processing batch not found');
    return this.prisma.processingBatch.update({
      where: { id },
      data: { status, ...(outputWeightKg && { outputWeightKg, yieldPercent: (outputWeightKg / b.inputWeightKg) * 100, completedAt: new Date() }) },
    });
  }

  async getStats() {
    const batches = await this.prisma.processingBatch.findMany();
    return {
      total: batches.length,
      inProgress: batches.filter((b: any) => b.status === 'IN_PROGRESS').length,
      completed: batches.filter((b: any) => b.status === 'COMPLETED').length,
    };
  }

  async complete(id: string, data: { outputWeightKg: number; warehouseId: string; finalMoisture?: number; dryingDays?: number; notes?: string }) {
    const batch = await this.prisma.processingBatch.findUnique({ 
      where: { id },
      include: {
        inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
          include: {
            coffee_origins: true,
          },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException('Processing batch not found');
    }

    if (batch.status === 'COMPLETED') {
      throw new BadRequestException('Batch already completed');
    }

    const outputWeightKg = parseFloat(data.outputWeightKg.toString());
    const yieldPercent = (outputWeightKg / batch.inputWeightKg) * 100;

    // Processing typically has 95-98% yield (less loss than roasting)
    const expectedYield = 96; // Processing expected yield
    const minYield = 93; // Minimum acceptable yield
    const isAbnormalLoss = yieldPercent < minYield;

    if (isAbnormalLoss) {
      console.warn(`[ABNORMAL LOSS] Processing Batch ${batch.batchNo}: ${yieldPercent.toFixed(2)}% yield is below minimum ${minYield}%`);
    }

    return this.prisma.$transaction(async (tx) => {
      const inputLot = batch.inventory_lots_processing_batches_inventoryLotIdToinventory_lots;

      // 1. Deduct roasted coffee inventory
      const newAvailable = inputLot.availableWeightKg - batch.inputWeightKg;

      if (newAvailable < 0) {
        throw new BadRequestException(
          `Insufficient inventory in lot ${inputLot.lotNo}. Available: ${inputLot.availableWeightKg} kg, Required: ${batch.inputWeightKg} kg`
        );
      }

      await tx.inventoryLot.update({
        where: { id: inputLot.id },
        data: { availableWeightKg: newAvailable },
      });

      // Create ledger entry for deduction
      await tx.inventoryLedger.create({
        data: {
          lotId: inputLot.id,
          type: 'OUT',
          quantity: batch.inputWeightKg,
          balanceAfter: newAvailable,
          reference: `Processing Batch: ${batch.batchNo}`,
          notes: `Roasted coffee consumed in processing (${batch.method}). Origin: ${inputLot.coffee_origins.name}`,
        },
      });

      // 2. Create processed coffee inventory lot
      const outputLotCount = await tx.inventoryLot.count();
      const outputLotNo = `LOT-${new Date().getFullYear()}-${String(outputLotCount + 1).padStart(4, '0')}`;

      const outputLot = await tx.inventoryLot.create({
        data: {
          lotNo: outputLotNo,
          originId: inputLot.originId,
          warehouseId: data.warehouseId,
          type: 'PROCESSED',
          roastLevel: inputLot.roastLevel, // Preserve roast level
          grade: inputLot.grade, // Preserve grade from roasted input
          totalWeightKg: outputWeightKg,
          availableWeightKg: outputWeightKg,
          moisturePercent: data.finalMoisture,
          notes: `Processed from batch ${batch.batchNo}. Method: ${batch.method}. Input: ${inputLot.lotNo}. Yield: ${yieldPercent.toFixed(2)}%`,
        },
      });

      // 3. Create ledger entry for processed coffee addition
      await tx.inventoryLedger.create({
        data: {
          lotId: outputLot.id,
          type: 'IN',
          quantity: outputWeightKg,
          balanceAfter: outputWeightKg,
          reference: `Processing Batch: ${batch.batchNo}`,
          notes: `Processed coffee produced via ${batch.method}. Roasted input: ${batch.inputWeightKg} kg, Yield: ${yieldPercent.toFixed(2)}%`,
        },
      });

      // 4. Update batch with completion details
      const updatedBatch = await tx.processingBatch.update({
        where: { id },
        data: {
          outputWeightKg,
          yieldPercent: parseFloat(yieldPercent.toFixed(2)),
          status: 'COMPLETED',
          completedAt: new Date(),
          finalMoisture: data.finalMoisture ? parseFloat(data.finalMoisture.toString()) : undefined,
          dryingDays: data.dryingDays ? parseInt(data.dryingDays.toString()) : undefined,
          notes: data.notes,
        },
        include: {
          inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
            include: {
              coffee_origins: true,
            },
          },
        },
      });

      // 5. Create abnormal loss notification if needed
      if (isAbnormalLoss) {
        const managers = await tx.user.findMany({
          where: {
            role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] },
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        const lossPct = (expectedYield - yieldPercent).toFixed(2);

        for (const manager of managers) {
          await tx.notification.create({
            data: {
              userId: manager.id,
              type: 'STOCK_ALERT',
              title: 'Abnormal Processing Loss Detected',
              message: `Processing batch ${batch.batchNo} (${batch.method}) yield ${yieldPercent.toFixed(2)}% is below minimum ${minYield}%. Loss: ${lossPct}%. Requires investigation.`,
              entityType: 'processing_batch',
              entityId: id,
            },
          });
        }
      }

      return {
        success: true,
        batch: updatedBatch,
        yieldPercent: parseFloat(yieldPercent.toFixed(2)),
        outputLot: {
          id: outputLot.id,
          lotNo: outputLot.lotNo,
          weightKg: outputWeightKg,
          type: 'PROCESSED',
        },
        inputLot: {
          lotNo: inputLot.lotNo,
          quantityUsed: batch.inputWeightKg,
        },
        isAbnormalLoss,
        expectedYield,
        message: isAbnormalLoss 
          ? 'Processing completed with abnormal loss. Manager notification sent.' 
          : 'Processing completed successfully',
      };
    });
  }
}