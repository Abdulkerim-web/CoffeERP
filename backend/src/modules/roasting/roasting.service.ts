import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class RoastingService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.roastingJob.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { inventory_lots: { include: { coffee_origins: true } }, machines: { select: { name: true } }, users: { select: { name: true } } } }),
      this.prisma.roastingJob.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const j = await this.prisma.roastingJob.findUnique({ where: { id },
      include: { inventory_lots: { include: { coffee_origins: true, warehouses: true } }, machines: true, users: { select: { name: true } } } });
    if (!j) throw new NotFoundException('Roasting job not found');
    return j;
  }

  async create(data: any, assignedRoasterId: string) {
    const count = await this.prisma.roastingJob.count();
    const jobNo = `RJ-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.roastingJob.create({ data: { jobNo, assignedRoasterId, ...data },
      include: { inventory_lots: { include: { coffee_origins: true } }, machines: { select: { name: true } } } });
  }

  async startBatch(jobId: string, data: { greenInputKg: number; roastLevel: string; temperature?: number; durationMinutes?: number }) {
    await this.findOne(jobId);
    const count = await this.prisma.roastingBatch.count();
    const batchNo = `RB-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    await this.prisma.roastingJob.update({ where: { id: jobId }, data: { status: 'IN_PROGRESS' } });
    return this.prisma.roastingBatch.create({
      data: { batchNo, roastingJobId: jobId, roastLevel: data.roastLevel as any, greenInputKg: data.greenInputKg, temperature: data.temperature, durationMinutes: data.durationMinutes, status: 'IN_PROGRESS' },
    });
  }

  async completeBatch(batchId: string, body: { roastedOutputKg: number; warehouseId: string; notes?: string }) {
    const batch = await this.prisma.roastingBatch.findUnique({ 
      where: { id: batchId },
      include: {
        roasting_jobs: {
          include: {
            roasting_job_lots: {
              include: {
                inventory_lots: {
                  include: {
                    coffee_origins: true,
                  },
                },
              },
              orderBy: { sequence: 'asc' }, // FIFO processing
            },
            coffee_origins: true,
          },
        },
      },
    });

    if (!batch) {
      throw new NotFoundException('Batch not found');
    }

    // PHASE 3: Conditional job completion protection
    // Pre-check for better error messages (non-critical race)
    if (batch.status === 'COMPLETED') {
      throw new BadRequestException('Batch already completed');
    }

    // Calculate yield percentage
    const yieldPercent = (body.roastedOutputKg / batch.greenInputKg) * 100;

    // Get yield standard for this roast level
    const yieldStandard = await this.prisma.roastYieldStandard.findUnique({
      where: { roastLevel: batch.roastLevel },
    });

    // Check for abnormal loss (if yield standard exists)
    const isAbnormalLoss = yieldStandard && yieldPercent < yieldStandard.minYieldPct;
    
    if (isAbnormalLoss) {
      // Log warning for abnormal loss - manager approval may be required
      console.warn(`[ABNORMAL LOSS] Batch ${batch.batchNo}: ${yieldPercent.toFixed(2)}% yield is below minimum ${yieldStandard.minYieldPct}%`);
    }

    return this.prisma.$transaction(async (tx) => {
      // PHASE 3: Atomic job status claim - only one request can succeed
      // Use updateMany with status guard to prevent duplicate completion
      const statusUpdate = await tx.roastingBatch.updateMany({
        where: {
          id: batchId,
          status: { not: 'COMPLETED' },  // Guard: must not be completed
        },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          roastedOutputKg: body.roastedOutputKg,
          yieldPercent,
          notes: body.notes,
        },
      });

      // Verify this request won the race
      if (statusUpdate.count === 0) {
        throw new BadRequestException(
          `Batch ${batch.batchNo} has already been completed by another request.`
        );
      }
      // 1. Deduct green coffee inventory using FIFO from roasting_job_lots
      const jobLots = batch.roasting_jobs.roasting_job_lots;
      
      if (!jobLots || jobLots.length === 0) {
        throw new BadRequestException(
          'No inventory lots assigned to this roasting job. Please assign green coffee lots first.'
        );
      }

      let remainingToDeduct = batch.greenInputKg;
      const deductionDetails = [];

      for (const jobLot of jobLots) {
        if (remainingToDeduct <= 0) break;

        const lot = jobLot.inventory_lots;
        
        // PHASE 2 FIX: Calculate consumption quantity
        // Use the minimum of: remaining needed, originally allocated, and currently reserved
        const deductQty = Math.min(
          remainingToDeduct, 
          jobLot.quantityKg,
          lot.reservedWeightKg  // FIXED: Check reserved, not available
        );

        if (deductQty > 0) {
          // PHASE 3: Conditional atomic inventory consumption
          // Prevents TOCTOU race - verify sufficient inventory IN the WHERE clause
          const updateResult = await tx.inventoryLot.updateMany({
            where: {
              id: lot.id,
              totalWeightKg: { gte: deductQty },      // Guard: sufficient physical
              reservedWeightKg: { gte: deductQty },   // Guard: sufficient reserved
            },
            data: { 
              totalWeightKg: { decrement: deductQty },      // Physical consumption
              reservedWeightKg: { decrement: deductQty },   // Reservation consumption
            },
          });

          // Verify update succeeded (count will be 0 if guards failed)
          if (updateResult.count === 0) {
            // Re-read lot to provide detailed error
            const currentLot = await tx.inventoryLot.findUnique({
              where: { id: lot.id },
              select: { 
                lotNo: true, 
                totalWeightKg: true, 
                reservedWeightKg: true 
              },
            });

            if (!currentLot) {
              throw new BadRequestException(
                `Inventory lot not found. Transaction aborted.`
              );
            }

            throw new BadRequestException(
              `Insufficient inventory in lot ${currentLot.lotNo}. ` +
              `Required: ${deductQty} kg. ` +
              `Physical: ${currentLot.totalWeightKg} kg, Reserved: ${currentLot.reservedWeightKg} kg. ` +
              `Inventory may have been concurrently consumed by another operation.`
            );
          }

          // Get updated lot to record correct physical balance in ledger
          const updatedLot = await tx.inventoryLot.findUnique({
            where: { id: lot.id },
            select: { totalWeightKg: true },
          });

          if (!updatedLot) {
            throw new BadRequestException(
              `Inventory lot ${lot.lotNo} not found after update. Transaction aborted.`
            );
          }

          // PHASE 2 FIX: Ledger balanceAfter must reflect physical inventory (totalWeightKg)
          await tx.inventoryLedger.create({
            data: {
              lotId: lot.id,
              type: 'OUT',
              quantity: deductQty,
              balanceAfter: updatedLot.totalWeightKg,  // FIXED: Physical balance, not available
              reference: `Roasting Batch: ${batch.batchNo}`,
              notes: `Green coffee consumed in roasting. Origin: ${lot.coffee_origins.name}, Roast: ${batch.roastLevel}`,
            },
          });

          deductionDetails.push({
            lotNo: lot.lotNo,
            lotId: lot.id,
            quantityKg: deductQty,
            origin: lot.coffee_origins.name,
          });

          remainingToDeduct -= deductQty;
        }
      }

      // Verify all input was deducted
      if (remainingToDeduct > 0.01) { // Allow small floating point tolerance
        throw new BadRequestException(
          `Insufficient reserved green coffee inventory. Still need ${remainingToDeduct.toFixed(2)} kg. ` +
          `This may indicate the roasting job allocation is incomplete or inventory has been over-allocated.`
        );
      }

      // 2. Create roasted coffee inventory lot
      const outputLotCount = await tx.inventoryLot.count();
      const outputLotNo = `LOT-${new Date().getFullYear()}-${String(outputLotCount + 1).padStart(4, '0')}`;

      // Determine grade based on yield and input grades
      const inputGrades = jobLots.map(jl => jl.inventory_lots.grade).filter(Boolean);
      const lowestGrade = this.determineLowestGrade(inputGrades);

      const outputLot = await tx.inventoryLot.create({
        data: {
          lotNo: outputLotNo,
          originId: batch.roasting_jobs.originId,
          warehouseId: body.warehouseId,
          type: 'ROASTED',
          roastLevel: batch.roastLevel,
          grade: lowestGrade as any, // Inherit lowest grade from input lots
          totalWeightKg: body.roastedOutputKg,
          availableWeightKg: body.roastedOutputKg,
          notes: `Roasted from batch ${batch.batchNo}. Yield: ${yieldPercent.toFixed(2)}%. Input: ${deductionDetails.map(d => d.lotNo).join(', ')}`,
        },
      });

      // 3. Create inventory ledger entry for roasted coffee addition
      await tx.inventoryLedger.create({
        data: {
          lotId: outputLot.id,
          type: 'IN',
          quantity: body.roastedOutputKg,
          balanceAfter: body.roastedOutputKg,
          reference: `Roasting Batch: ${batch.batchNo}`,
          notes: `Roasted coffee produced. Green input: ${batch.greenInputKg} kg, Yield: ${yieldPercent.toFixed(2)}%`,
        },
      });

      // 4. Link output lot to batch (status already set above)
      const updatedBatch = await tx.roastingBatch.update({ 
        where: { id: batchId },
        data: { 
          outputLotId: outputLot.id, // Link to output lot
        },
        include: {
          output_lot: true,
          roasting_jobs: {
            include: {
              coffee_origins: true,
            },
          },
        },
      });

      // 5. Update roasting job status
      await tx.roastingJob.update({ 
        where: { id: batch.roastingJobId }, 
        data: { status: 'COMPLETED' } 
      });

      // 6. Create abnormal loss notification if needed
      if (isAbnormalLoss && yieldStandard) {
        // Find managers to notify
        const managers = await tx.user.findMany({
          where: {
            role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] },
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        const lossPct = (yieldStandard.expectedYieldPct - yieldPercent).toFixed(2);

        for (const manager of managers) {
          await tx.notification.create({
            data: {
              userId: manager.id,
              type: 'STOCK_ALERT',
              title: 'Abnormal Roasting Loss Detected',
              message: `Batch ${batch.batchNo} yield ${yieldPercent.toFixed(2)}% is below minimum ${yieldStandard.minYieldPct}% for ${batch.roastLevel} roast. Loss: ${lossPct}%. Requires investigation.`,
              entityType: 'roasting_batch',
              entityId: batchId,
            },
          });
        }
      }

      return { 
        success: true,
        batch: updatedBatch,
        yieldPercent: Math.round(yieldPercent * 10) / 10,
        outputLot: {
          id: outputLot.id,
          lotNo: outputLot.lotNo,
          weightKg: body.roastedOutputKg,
        },
        deductionDetails,
        isAbnormalLoss,
        expectedYield: yieldStandard?.expectedYieldPct,
        message: isAbnormalLoss 
          ? 'Batch completed with abnormal loss. Manager notification sent.' 
          : 'Batch completed successfully',
      };
    });
  }

  /**
   * Determine the lowest quality grade from a list of grades
   * Grade hierarchy: SPECIALTY > PREMIUM > GRADE_1 > GRADE_2 > GRADE_3 > BELOW_GRADE
   */
  private determineLowestGrade(grades: (string | null)[]): string | null {
    if (!grades || grades.length === 0) return null;

    const gradeOrder = ['SPECIALTY', 'PREMIUM', 'GRADE_1', 'GRADE_2', 'GRADE_3', 'BELOW_GRADE'];
    let lowestIndex = -1;

    for (const grade of grades) {
      if (grade) {
        const index = gradeOrder.indexOf(grade);
        if (index > lowestIndex) {
          lowestIndex = index;
        }
      }
    }

    return lowestIndex >= 0 ? gradeOrder[lowestIndex] : null;
  }

  /**
   * Assign green coffee lots to a roasting job
   * Enforces same-origin rule and FIFO allocation
   */
  async assignLotsToJob(jobId: string, lots: { lotId: string; quantityKg: number }[]) {
    const job = await this.prisma.roastingJob.findUnique({
      where: { id: jobId },
      include: {
        coffee_origins: true,
        inventory_lots: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Roasting job not found');
    }

    if (job.status !== 'SCHEDULED' && job.status !== 'PENDING') {
      throw new BadRequestException('Can only assign lots to scheduled/pending jobs');
    }

    // Validate all lots are GREEN coffee and same origin
    const lotDetails = await this.prisma.inventoryLot.findMany({
      where: {
        id: { in: lots.map(l => l.lotId) },
      },
      include: {
        coffee_origins: true,
      },
    });

    // Verify all lots exist
    if (lotDetails.length !== lots.length) {
      throw new BadRequestException('One or more lot IDs are invalid');
    }

    // Verify all are GREEN coffee
    const nonGreenLots = lotDetails.filter(l => l.type !== 'GREEN');
    if (nonGreenLots.length > 0) {
      throw new BadRequestException(
        `Cannot use non-green coffee lots: ${nonGreenLots.map(l => l.lotNo).join(', ')}`
      );
    }

    // Verify all have the same origin as the job
    const wrongOriginLots = lotDetails.filter(l => l.originId !== job.originId);
    if (wrongOriginLots.length > 0) {
      throw new BadRequestException(
        `All lots must be from origin: ${job.coffee_origins.name}. Invalid lots: ${wrongOriginLots.map(l => `${l.lotNo} (${l.coffee_origins.name})`).join(', ')}`
      );
    }

    // Create roasting_job_lots entries and reserve inventory
    return this.prisma.$transaction(async (tx) => {
      // STEP 1: Release existing reservations if reassigning
      const existingAssignments = await tx.roastingJobLot.findMany({
        where: { roastingJobId: jobId },
      });

      if (existingAssignments.length > 0) {
        // Release previous reservations
        for (const assignment of existingAssignments) {
          await tx.inventoryLot.update({
            where: { id: assignment.inventoryLotId },
            data: {
              availableWeightKg: { increment: assignment.quantityKg },
              reservedWeightKg: { decrement: assignment.quantityKg },
            },
          });
        }

        // Delete old assignments
        await tx.roastingJobLot.deleteMany({
          where: { roastingJobId: jobId },
        });
      }

      // STEP 2: Create new assignments and reserve inventory
      const createdLots = [];
      for (let i = 0; i < lots.length; i++) {
        // PHASE 3 FIX: Conditional atomic reservation
        // Prevents TOCTOU race - verify sufficient inventory IN the WHERE clause
        const lot = lotDetails.find(l => l.id === lots[i].lotId);
        
        const reservationResult = await tx.inventoryLot.updateMany({
          where: {
            id: lots[i].lotId,
            availableWeightKg: { gte: lots[i].quantityKg },  // Guard: sufficient available
          },
          data: {
            availableWeightKg: { decrement: lots[i].quantityKg },
            reservedWeightKg: { increment: lots[i].quantityKg },
          },
        });

        // Verify reservation succeeded (count will be 0 if guard failed)
        if (reservationResult.count === 0) {
          // Re-read lot to provide detailed error
          const currentLot = await tx.inventoryLot.findUnique({
            where: { id: lots[i].lotId },
            select: {
              lotNo: true,
              availableWeightKg: true,
              reservedWeightKg: true,
              totalWeightKg: true,
            },
          });

          if (!currentLot) {
            throw new BadRequestException(
              `Inventory lot not found. Transaction aborted.`
            );
          }

          throw new BadRequestException(
            `Insufficient available inventory in lot ${currentLot.lotNo}. ` +
            `Required: ${lots[i].quantityKg} kg. ` +
            `Available: ${currentLot.availableWeightKg} kg (${currentLot.reservedWeightKg} kg reserved). ` +
            `Inventory may have been concurrently reserved by another operation.`
          );
        }

        // Create assignment record
        const created = await tx.roastingJobLot.create({
          data: {
            roastingJobId: jobId,
            inventoryLotId: lots[i].lotId,
            quantityKg: lots[i].quantityKg,
            sequence: i + 1, // FIFO order
          },
          include: {
            inventory_lots: {
              include: {
                coffee_origins: true,
              },
            },
          },
        });
        createdLots.push(created);
      }

      return {
        success: true,
        message: 'Lots assigned and reserved successfully',
        assignedLots: createdLots.map(cl => ({
          lotNo: cl.inventory_lots.lotNo,
          quantityKg: cl.quantityKg,
          available: cl.inventory_lots.availableWeightKg,
          origin: cl.inventory_lots.coffee_origins.name,
          sequence: cl.sequence,
        })),
        totalQuantity: lots.reduce((sum, l) => sum + l.quantityKg, 0),
      };
    });
  }

  /**
   * Cancel a roasting job and release all reserved green inventory
   * PHASE 1: Implements reservation release for job cancellation
   */
  async cancelRoastingJob(jobId: string) {
    const job = await this.prisma.roastingJob.findUnique({
      where: { id: jobId },
      include: {
        roasting_job_lots: {
          include: {
            inventory_lots: true,
          },
        },
        roasting_batches: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Roasting job not found');
    }

    if (job.status === 'COMPLETED') {
      throw new BadRequestException('Cannot cancel completed roasting job');
    }

    if (job.roasting_batches.some(b => b.status === 'IN_PROGRESS' || b.status === 'COMPLETED')) {
      throw new BadRequestException('Cannot cancel job with active or completed batches');
    }

    return this.prisma.$transaction(async (tx) => {
      // PHASE 3 FIX: Atomic status claim - only one cancellation can succeed
      // Use updateMany with status guard to prevent duplicate cancellation
      const statusUpdate = await tx.roastingJob.updateMany({
        where: {
          id: jobId,
          status: { notIn: ['CANCELLED', 'COMPLETED'] },  // Guard: not already cancelled/completed
        },
        data: {
          status: 'CANCELLED',
        },
      });

      // Verify this request won the race
      if (statusUpdate.count === 0) {
        // Job was already cancelled or completed
        const currentJob = await tx.roastingJob.findUnique({
          where: { id: jobId },
          select: { status: true, jobNo: true },
        });

        if (currentJob?.status === 'CANCELLED') {
          throw new BadRequestException(
            `Roasting job ${job.jobNo} has already been cancelled by another request.`
          );
        } else if (currentJob?.status === 'COMPLETED') {
          throw new BadRequestException('Cannot cancel completed roasting job');
        } else {
          throw new BadRequestException('Cannot cancel roasting job');
        }
      }

      // Release all reserved green inventory (only if status update succeeded)
      for (const assignment of job.roasting_job_lots) {
        await tx.inventoryLot.update({
          where: { id: assignment.inventoryLotId },
          data: {
            availableWeightKg: { increment: assignment.quantityKg },
            reservedWeightKg: { decrement: assignment.quantityKg },
          },
        });
      }

      // Delete all lot assignments
      await tx.roastingJobLot.deleteMany({
        where: { roastingJobId: jobId },
      });

      // Read cancelled job for response
      const cancelledJob = await tx.roastingJob.findUnique({
        where: { id: jobId },
        include: {
          coffee_origins: true,
        },
      });

      if (!cancelledJob) {
        throw new NotFoundException('Roasting job not found after cancellation');
      }

      return {
        success: true,
        message: 'Roasting job cancelled and inventory released',
        job: {
          id: cancelledJob.id,
          jobNo: cancelledJob.jobNo,
          origin: cancelledJob.coffee_origins.name,
          status: cancelledJob.status,
        },
        releasedQuantityKg: job.roasting_job_lots.reduce((sum, l) => sum + l.quantityKg, 0),
      };
    });
  }

  async getStats() {
    const batches = await this.prisma.roastingBatch.findMany({ where: { status: 'COMPLETED' } });
    const totalGreenUsed = batches.reduce((s: number, b: any) => s + b.greenInputKg, 0);
    const totalRoasted = batches.reduce((s: number, b: any) => s + (b.roastedOutputKg ?? 0), 0);
    const avgYield = batches.length ? batches.reduce((s: number, b: any) => s + (b.yieldPercent ?? 0), 0) / batches.length : 0;
    return { totalBatches: batches.length, totalGreenUsed, totalRoasted, avgYield: Math.round(avgYield * 10) / 10 };
  }
}