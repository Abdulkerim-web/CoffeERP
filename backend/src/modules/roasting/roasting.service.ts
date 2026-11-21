import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class RoastingService {
  constructor(private readonly prisma: PrismaService) {}

  // ═══════════════════════════════════════════════════════════
  //  QUERIES: Jobs, Detail, Eligible Lots, Batches, Stats
  // ═══════════════════════════════════════════════════════════

  async findAll(query: PaginationDto & { status?: string; originId?: string }) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.originId) where.originId = query.originId;

    const [data, total] = await Promise.all([
      this.prisma.roastingJob.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          coffee_origins: true,
          inventory_lots: { include: { coffee_origins: true, warehouses: true } },
          machines: { select: { id: true, name: true, model: true, status: true } },
          users: { select: { id: true, name: true, email: true } },
          roasting_job_lots: {
            include: {
              inventory_lots: {
                select: { id: true, lotNo: true, grade: true, totalWeightKg: true, availableWeightKg: true, reservedWeightKg: true },
              },
            },
            orderBy: { sequence: 'asc' },
          },
          roasting_batches: {
            include: {
              output_lot: {
                select: { id: true, lotNo: true, totalWeightKg: true, roastLevel: true, type: true },
              },
            },
            orderBy: { startedAt: 'desc' },
          },
        },
      }),
      this.prisma.roastingJob.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const j = await this.prisma.roastingJob.findUnique({
      where: { id },
      include: {
        coffee_origins: true,
        machines: true,
        users: { select: { id: true, name: true, email: true } },
        inventory_lots: {
          include: {
            coffee_origins: true,
            warehouses: true,
            receiving_records: {
              include: { suppliers: { select: { name: true } } },
            },
          },
        },
        roasting_job_lots: {
          include: {
            inventory_lots: {
              include: {
                coffee_origins: true,
                warehouses: true,
                receiving_records: {
                  include: { suppliers: { select: { name: true } } },
                },
              },
            },
          },
          orderBy: { sequence: 'asc' },
        },
        roasting_batches: {
          include: {
            output_lot: {
              include: { warehouses: true },
            },
          },
          orderBy: { startedAt: 'desc' },
        },
      },
    });
    if (!j) throw new NotFoundException('Roasting job not found');
    return j;
  }

  /**
   * Get eligible green coffee lots for roasting.
   * STRICT BUSINESS RULES:
   * 1. Only type: 'GREEN'
   * 2. Must be active (isActive: true)
   * 3. Available weight > 0
   * 4. Must have passed full receiving/QC/Storekeeper acceptance (status: 'ACCEPTED').
   *    Temporarily held (HOLDING), awaiting QC (PENDING), quarantined (QUARANTINED),
   *    or unaccepted lots are strictly excluded.
   * 5. Filterable by originId to ensure single-origin roasting.
   */
  async getEligibleGreenLots(originId?: string) {
    const where: any = {
      type: 'GREEN',
      isActive: true,
      availableWeightKg: { gt: 0 },
    };

    if (originId) {
      where.originId = originId;
    }

    // Must be either an accepted receiving record, or standalone lot with no pending GRN
    where.OR = [
      { receivingRecordId: null },
      { receiving_records: { status: 'ACCEPTED' } },
    ];

    return this.prisma.inventoryLot.findMany({
      where,
      orderBy: [
        { originId: 'asc' },
        { createdAt: 'asc' }, // FIFO
      ],
      include: {
        coffee_origins: { select: { id: true, name: true, region: true, code: true } },
        warehouses: { select: { id: true, name: true, code: true } },
        receiving_records: {
          select: {
            id: true,
            grnNo: true,
            status: true,
            confirmedAt: true,
            netWeightKg: true,
            acceptedWeightKg: true,
            suppliers: { select: { id: true, name: true } },
          },
        },
      },
    });
  }

  async getBatches(query: PaginationDto & { jobId?: string; status?: string }) {
    const { page = 1, limit = 20, status, jobId } = query as any;
    const skip = (page - 1) * limit;
    const where: any = {};
    if (status) where.status = status;
    if (jobId) where.roastingJobId = jobId;

    const [data, total] = await Promise.all([
      this.prisma.roastingBatch.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startedAt: 'desc' },
        include: {
          output_lot: {
            include: {
              warehouses: { select: { id: true, name: true, code: true } },
            },
          },
          roasting_jobs: {
            include: {
              coffee_origins: { select: { id: true, name: true, code: true, region: true } },
              machines: { select: { id: true, name: true, model: true } },
              users: { select: { id: true, name: true, email: true } },
              roasting_job_lots: {
                include: {
                  inventory_lots: {
                    select: { id: true, lotNo: true, grade: true, totalWeightKg: true },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.roastingBatch.count({ where }),
    ]);

    // Enhance each batch with loss metrics
    const enhancedData = data.map((b) => {
      const greenInput = b.greenInputKg;
      const roastedOutput = b.roastedOutputKg ?? 0;
      const roastLossKg = b.status === 'COMPLETED' ? Number((greenInput - roastedOutput).toFixed(2)) : null;
      const lossPercent = b.status === 'COMPLETED' && greenInput > 0
        ? Number(((roastLossKg! / greenInput) * 100).toFixed(2))
        : null;
      return {
        ...b,
        roastLossKg,
        lossPercent,
      };
    });

    return paginate(enhancedData, total, page, limit);
  }

  async findOneBatch(batchId: string) {
    const batch = await this.prisma.roastingBatch.findUnique({
      where: { id: batchId },
      include: {
        output_lot: {
          include: {
            warehouses: true,
            inventory_ledger: { orderBy: { createdAt: 'desc' } },
          },
        },
        roasting_jobs: {
          include: {
            coffee_origins: true,
            machines: true,
            users: { select: { id: true, name: true, email: true } },
            roasting_job_lots: {
              include: {
                inventory_lots: {
                  include: {
                    coffee_origins: true,
                    warehouses: true,
                    receiving_records: { include: { suppliers: true } },
                  },
                },
              },
              orderBy: { sequence: 'asc' },
            },
          },
        },
      },
    });

    if (!batch) throw new NotFoundException('Roasting batch not found');

    const greenInput = batch.greenInputKg;
    const roastedOutput = batch.roastedOutputKg ?? 0;
    const roastLossKg = batch.status === 'COMPLETED' ? Number((greenInput - roastedOutput).toFixed(2)) : null;
    const lossPercent = b_status(batch.status, greenInput, roastLossKg);

    return {
      ...batch,
      roastLossKg,
      lossPercent,
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  JOB CREATION & ALLOCATION: Same-Origin & Concurrency Safety
  // ═══════════════════════════════════════════════════════════

  /**
   * Create a roasting job. Supports atomic green coffee allocation at creation.
   * Enforces:
   * 1. Target weight > 0
   * 2. Origin verification
   * 3. Same-origin constraint (no mixing origins)
   * 4. Multi-lot allocation of the same origin
   * 5. Atomic reservation of inventory (prevents over-allocation)
   * 6. Verification of Storekeeper final acceptance (no holding/quarantined coffee)
   */
  async create(data: any, assignedRoasterId: string) {
    const originId = data.originId;
    if (!originId) throw new BadRequestException('Coffee origin is required.');

    const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: originId } });
    if (!origin) throw new BadRequestException('Selected coffee origin does not exist.');

    const targetWeightKg = Number(data.targetWeightKg);
    if (!Number.isFinite(targetWeightKg) || targetWeightKg <= 0) {
      throw new BadRequestException('Target weight must be greater than zero.');
    }

    // Determine normalized lot allocations
    let rawLots: { lotId: string; quantityKg: number }[] = [];
    if (Array.isArray(data.lots) && data.lots.length > 0) {
      rawLots = data.lots.map((l: any) => ({
        lotId: l.lotId,
        quantityKg: Number(l.quantityKg),
      }));
    } else if (data.lotId) {
      rawLots = [{ lotId: data.lotId, quantityKg: targetWeightKg }];
    }

    // Validate allocated lots if provided
    if (rawLots.length > 0) {
      const totalAllocated = rawLots.reduce((sum, l) => sum + l.quantityKg, 0);
      if (Math.abs(totalAllocated - targetWeightKg) > 0.05) {
        throw new BadRequestException(
          `Allocated lot quantities (${totalAllocated} kg) must match target weight (${targetWeightKg} kg).`,
        );
      }

      // Check for duplicate lot IDs
      const lotIds = rawLots.map((l) => l.lotId);
      if (new Set(lotIds).size !== lotIds.length) {
        throw new BadRequestException('Duplicate inventory lots in allocation list are not allowed.');
      }

      // Verify all lots in database
      const lotDetails = await this.prisma.inventoryLot.findMany({
        where: { id: { in: lotIds } },
        include: {
          coffee_origins: true,
          receiving_records: true,
        },
      });

      if (lotDetails.length !== lotIds.length) {
        throw new BadRequestException('One or more selected inventory lots were not found.');
      }

      // 1. Verify all are GREEN coffee
      const nonGreenLots = lotDetails.filter((l) => l.type !== 'GREEN');
      if (nonGreenLots.length > 0) {
        throw new BadRequestException(
          `Cannot allocate non-green coffee lots: ${nonGreenLots.map((l) => l.lotNo).join(', ')}`,
        );
      }

      // 2. Verify all are active
      const inactiveLots = lotDetails.filter((l) => !l.isActive);
      if (inactiveLots.length > 0) {
        throw new BadRequestException(
          `Cannot allocate inactive inventory lots: ${inactiveLots.map((l) => l.lotNo).join(', ')}`,
        );
      }

      // 3. Strict Same-Origin Rule: NO MIXING ORIGINS
      const wrongOriginLots = lotDetails.filter((l) => l.originId !== originId);
      if (wrongOriginLots.length > 0) {
        throw new BadRequestException(
          `One roasting batch must not mix different coffee origins. All allocated lots must belong to ${origin.name}. Invalid: ${wrongOriginLots.map((l) => `${l.lotNo} (${l.coffee_origins?.name})`).join(', ')}`,
        );
      }

      // 4. Verify Storekeeper final acceptance: coffee in holding or awaiting QC cannot be used
      const unacceptedLots = lotDetails.filter(
        (l) => l.receiving_records && l.receiving_records.status !== 'ACCEPTED',
      );
      if (unacceptedLots.length > 0) {
        throw new BadRequestException(
          `Cannot allocate lots that have not completed Storekeeper final acceptance: ${unacceptedLots.map((l) => `${l.lotNo} (${l.receiving_records?.status})`).join(', ')}`,
        );
      }

      // Transactional atomic reservation and job creation
      return this.prisma.$transaction(async (tx) => {
        // Reserve each lot atomically with available weight guard
        for (const alloc of rawLots) {
          const res = await tx.inventoryLot.updateMany({
            where: {
              id: alloc.lotId,
              availableWeightKg: { gte: alloc.quantityKg },
            },
            data: {
              availableWeightKg: { decrement: alloc.quantityKg },
              reservedWeightKg: { increment: alloc.quantityKg },
            },
          });

          if (res.count === 0) {
            const currentLot = await tx.inventoryLot.findUnique({
              where: { id: alloc.lotId },
              select: { lotNo: true, availableWeightKg: true, reservedWeightKg: true },
            });
            throw new BadRequestException(
              `Insufficient available inventory in lot ${currentLot?.lotNo || alloc.lotId}. Required: ${alloc.quantityKg} kg, Available: ${currentLot?.availableWeightKg || 0} kg.`,
            );
          }
        }

        const count = await tx.roastingJob.count();
        const jobNo = `RJ-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

        const job = await tx.roastingJob.create({
          data: {
            jobNo,
            assignedRoasterId,
            originId,
            lotId: rawLots[0].lotId,
            machineId: data.machineId || null,
            roastLevel: data.roastLevel,
            targetWeightKg,
            scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
            status: 'SCHEDULED',
            notes: data.notes || null,
          },
          include: {
            coffee_origins: true,
            machines: { select: { id: true, name: true, model: true } },
            users: { select: { id: true, name: true } },
          },
        });

        // Create roasting_job_lots for all allocated lots
        for (let i = 0; i < rawLots.length; i++) {
          await tx.roastingJobLot.create({
            data: {
              roastingJobId: job.id,
              inventoryLotId: rawLots[i].lotId,
              quantityKg: rawLots[i].quantityKg,
              sequence: i + 1,
            },
          });
        }

        // Return full job details
        return tx.roastingJob.findUnique({
          where: { id: job.id },
          include: {
            coffee_origins: true,
            machines: true,
            users: { select: { id: true, name: true, email: true } },
            roasting_job_lots: {
              include: {
                inventory_lots: {
                  include: { coffee_origins: true, warehouses: true },
                },
              },
              orderBy: { sequence: 'asc' },
            },
          },
        });
      });
    }

    // Fallback: create scheduled job without initial lots (to be assigned later)
    const count = await this.prisma.roastingJob.count();
    const jobNo = `RJ-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.roastingJob.create({
      data: {
        jobNo,
        assignedRoasterId,
        originId,
        lotId: data.lotId || '',
        machineId: data.machineId || null,
        roastLevel: data.roastLevel,
        targetWeightKg,
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
        status: 'SCHEDULED',
        notes: data.notes || null,
      },
      include: {
        coffee_origins: true,
        machines: { select: { name: true } },
        users: { select: { name: true } },
      },
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  ROASTING EXECUTION & BATCHES: Start, Complete, Yield/Loss
  // ═══════════════════════════════════════════════════════════

  /**
   * Start a roasting batch. Transitions job to IN_PROGRESS.
   * Records production parameters: input kg, temperature, duration, roaster.
   */
  async startBatch(
    jobId: string,
    data: { greenInputKg?: number; roastLevel?: string; temperature?: number; durationMinutes?: number; notes?: string },
  ) {
    const job = await this.findOne(jobId);
    if (job.status === 'COMPLETED' || job.status === 'CANCELLED') {
      throw new BadRequestException(`Cannot start batch for a ${job.status} roasting job.`);
    }

    // Determine input weight
    const greenInputKg = Number(data.greenInputKg || job.targetWeightKg);
    if (!Number.isFinite(greenInputKg) || greenInputKg <= 0) {
      throw new BadRequestException('Green coffee input quantity must be greater than zero.');
    }

    const count = await this.prisma.roastingBatch.count();
    const batchNo = `RB-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    await this.prisma.roastingJob.update({
      where: { id: jobId },
      data: { status: 'IN_PROGRESS' },
    });

    return this.prisma.roastingBatch.create({
      data: {
        batchNo,
        roastingJobId: jobId,
        roastLevel: (data.roastLevel || job.roastLevel) as any,
        greenInputKg,
        temperature: data.temperature || null,
        durationMinutes: data.durationMinutes || null,
        status: 'IN_PROGRESS',
        notes: data.notes || null,
        startedAt: new Date(),
      },
      include: {
        roasting_jobs: {
          include: {
            coffee_origins: true,
            machines: true,
          },
        },
      },
    });
  }

  /**
   * Complete roasting batch:
   * 1. Validate actual output weight: must be > 0 and <= green input.
   * 2. Compute accurate Roast Loss (kg) and Yield (%) from actual measurements.
   * 3. Atomically consume green coffee from assigned source lots via FIFO.
   * 4. Deduct totalWeightKg (physical) and reservedWeightKg (reservation).
   * 5. Record InventoryLedger entry ('OUT') for each green lot.
   * 6. Register roasted output lot ('ROASTED') in Roasted Coffee Warehouse.
   * 7. Record InventoryLedger entry ('IN') for roasted coffee.
   * 8. Link outputLot to batch and complete job.
   */
  async completeBatch(
    batchId: string,
    body: { roastedOutputKg: number; warehouseId?: string; durationMinutes?: number; temperature?: number; notes?: string },
  ) {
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
              orderBy: { sequence: 'asc' }, // FIFO
            },
            coffee_origins: true,
          },
        },
      },
    });

    if (!batch) throw new NotFoundException('Roasting batch not found');
    if (batch.status === 'COMPLETED') throw new BadRequestException('Batch already completed');

    const roastedOutputKg = Number(body.roastedOutputKg);
    if (!Number.isFinite(roastedOutputKg) || roastedOutputKg <= 0) {
      throw new BadRequestException('Roasted output weight must be a positive number.');
    }

    if (roastedOutputKg > batch.greenInputKg) {
      throw new BadRequestException(
        `Roasted output weight (${roastedOutputKg} kg) cannot exceed green coffee input weight (${batch.greenInputKg} kg). Roasting inherently results in moisture loss.`,
      );
    }

    // Accurate production metrics based on real recorded values
    const roastLossKg = Number((batch.greenInputKg - roastedOutputKg).toFixed(2));
    const yieldPercent = Number(((roastedOutputKg / batch.greenInputKg) * 100).toFixed(2));
    const lossPercent = Number(((roastLossKg / batch.greenInputKg) * 100).toFixed(2));

    // Get yield standard for this roast level
    const yieldStandard = await this.prisma.roastYieldStandard.findUnique({
      where: { roastLevel: batch.roastLevel },
    });

    const isAbnormalLoss = yieldStandard && yieldPercent < yieldStandard.minYieldPct;
    if (isAbnormalLoss) {
      console.warn(
        `[ABNORMAL LOSS] Batch ${batch.batchNo}: ${yieldPercent}% yield is below minimum ${yieldStandard.minYieldPct}% for ${batch.roastLevel} roast.`,
      );
    }

    // Resolve warehouse: use specified warehouse, or default to Roasted Coffee Store
    let targetWarehouseId = body.warehouseId;
    if (!targetWarehouseId) {
      const roastedWh = await this.prisma.warehouse.findFirst({
        where: {
          OR: [
            { type: 'ROASTED_COFFEE' },
            { code: 'WH-ROASTED' },
          ],
        },
      });
      targetWarehouseId = roastedWh?.id;
    }
    if (!targetWarehouseId) {
      const anyWh = await this.prisma.warehouse.findFirst();
      targetWarehouseId = anyWh?.id;
    }
    if (!targetWarehouseId) {
      throw new BadRequestException('No suitable warehouse found for roasted coffee output registration.');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Atomic status claim: prevents concurrent double-completion
      const statusUpdate = await tx.roastingBatch.updateMany({
        where: {
          id: batchId,
          status: { not: 'COMPLETED' },
        },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          roastedOutputKg,
          yieldPercent,
          temperature: body.temperature ?? batch.temperature,
          durationMinutes: body.durationMinutes ?? batch.durationMinutes,
          notes: body.notes || batch.notes,
        },
      });

      if (statusUpdate.count === 0) {
        throw new BadRequestException(
          `Batch ${batch.batchNo} has already been completed by another request.`,
        );
      }

      // 2. Deduct green coffee inventory using FIFO from assigned lots
      const jobLots = batch.roasting_jobs.roasting_job_lots;
      if (!jobLots || jobLots.length === 0) {
        throw new BadRequestException(
          'No inventory lots assigned to this roasting job. Please assign green coffee lots first.',
        );
      }

      let remainingToDeduct = batch.greenInputKg;
      const deductionDetails: { lotNo: string; lotId: string; quantityKg: number; origin: string }[] = [];

      for (const jobLot of jobLots) {
        if (remainingToDeduct <= 0) break;

        const lot = jobLot.inventory_lots;
        const deductQty = Math.min(remainingToDeduct, jobLot.quantityKg, lot.reservedWeightKg);

        if (deductQty > 0) {
          // Atomic consumption: guard both total and reserved balances
          const updateResult = await tx.inventoryLot.updateMany({
            where: {
              id: lot.id,
              totalWeightKg: { gte: deductQty },
              reservedWeightKg: { gte: deductQty },
            },
            data: {
              totalWeightKg: { decrement: deductQty },
              reservedWeightKg: { decrement: deductQty },
            },
          });

          if (updateResult.count === 0) {
            const currentLot = await tx.inventoryLot.findUnique({
              where: { id: lot.id },
              select: { lotNo: true, totalWeightKg: true, reservedWeightKg: true },
            });
            throw new BadRequestException(
              `Insufficient inventory in lot ${currentLot?.lotNo || lot.id}. Required: ${deductQty} kg, Physical: ${currentLot?.totalWeightKg || 0} kg, Reserved: ${currentLot?.reservedWeightKg || 0} kg.`,
            );
          }

          const updatedLot = await tx.inventoryLot.findUnique({
            where: { id: lot.id },
            select: { totalWeightKg: true },
          });

          // Ledger entry: Green coffee consumption
          await tx.inventoryLedger.create({
            data: {
              lotId: lot.id,
              type: 'OUT',
              quantity: deductQty,
              balanceAfter: updatedLot!.totalWeightKg,
              reference: `Roasting Batch: ${batch.batchNo}`,
              notes: `Green coffee consumed in roasting. Origin: ${lot.coffee_origins.name}, Roast: ${batch.roastLevel}, Loss: ${roastLossKg} kg (${lossPercent}%)`,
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

      if (remainingToDeduct > 0.05) {
        throw new BadRequestException(
          `Insufficient reserved green coffee inventory. Still need ${remainingToDeduct.toFixed(2)} kg. Verify job allocation.`,
        );
      }

      // 3. Create roasted coffee inventory lot
      const outputLotCount = await tx.inventoryLot.count();
      const outputLotNo = `LOT-${new Date().getFullYear()}-${String(outputLotCount + 1).padStart(4, '0')}`;

      const inputGrades = jobLots.map((jl) => jl.inventory_lots.grade).filter(Boolean);
      const lowestGrade = this.determineLowestGrade(inputGrades);

      const outputLot = await tx.inventoryLot.create({
        data: {
          lotNo: outputLotNo,
          originId: batch.roasting_jobs.originId,
          warehouseId: targetWarehouseId!,
          type: 'ROASTED',
          roastLevel: batch.roastLevel,
          grade: lowestGrade as any,
          totalWeightKg: roastedOutputKg,
          availableWeightKg: roastedOutputKg,
          reservedWeightKg: 0,
          isActive: true,
          notes: `Roasted from batch ${batch.batchNo}. Input: ${batch.greenInputKg} kg, Output: ${roastedOutputKg} kg, Yield: ${yieldPercent}%, Loss: ${roastLossKg} kg (${lossPercent}%). Source green lots: ${deductionDetails.map((d) => d.lotNo).join(', ')}`,
        },
      });

      // 4. Create inventory ledger entry for roasted coffee addition
      await tx.inventoryLedger.create({
        data: {
          lotId: outputLot.id,
          type: 'IN',
          quantity: roastedOutputKg,
          balanceAfter: roastedOutputKg,
          reference: `Roasting Batch: ${batch.batchNo}`,
          notes: `Roasted coffee produced. Green input: ${batch.greenInputKg} kg, Yield: ${yieldPercent}%, Loss: ${roastLossKg} kg`,
        },
      });

      // 5. Link output lot to batch
      const updatedBatch = await tx.roastingBatch.update({
        where: { id: batchId },
        data: { outputLotId: outputLot.id },
        include: {
          output_lot: { include: { warehouses: true } },
          roasting_jobs: { include: { coffee_origins: true } },
        },
      });

      // 6. Complete roasting job
      await tx.roastingJob.update({
        where: { id: batch.roastingJobId },
        data: { status: 'COMPLETED' },
      });

      // 7. Notify managers if abnormal loss occurred
      if (isAbnormalLoss && yieldStandard) {
        const managers = await tx.user.findMany({
          where: {
            role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] },
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        for (const manager of managers) {
          await tx.notification.create({
            data: {
              userId: manager.id,
              type: 'STOCK_ALERT',
              title: 'Abnormal Roasting Loss Detected',
              message: `Batch ${batch.batchNo} yield ${yieldPercent.toFixed(2)}% is below minimum ${yieldStandard.minYieldPct}% for ${batch.roastLevel} roast. Loss: ${lossPercent.toFixed(2)}%.`,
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
        roastLossKg,
        lossPercent,
        greenInputKg: batch.greenInputKg,
        roastedOutputKg,
        outputLot: {
          id: outputLot.id,
          lotNo: outputLot.lotNo,
          weightKg: roastedOutputKg,
          roastLevel: batch.roastLevel,
          origin: batch.roasting_jobs.coffee_origins.name,
        },
        deductionDetails,
        isAbnormalLoss,
        expectedYield: yieldStandard?.expectedYieldPct,
        message: isAbnormalLoss
          ? 'Batch completed with abnormal loss. Manager notification sent.'
          : 'Batch completed successfully and registered in roasted inventory.',
      };
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  LOT ASSIGNMENT & CANCELLATION
  // ═══════════════════════════════════════════════════════════

  /**
   * Assign green coffee lots to an existing roasting job.
   * Enforces single-origin rule, Storekeeper acceptance, and atomic reservation.
   */
  async assignLotsToJob(jobId: string, lots: { lotId: string; quantityKg: number }[]) {
    const job = await this.prisma.roastingJob.findUnique({
      where: { id: jobId },
      include: { coffee_origins: true, inventory_lots: true },
    });

    if (!job) throw new NotFoundException('Roasting job not found');
    if (job.status !== 'SCHEDULED' && job.status !== 'PENDING') {
      throw new BadRequestException('Can only assign lots to scheduled/pending jobs');
    }

    const lotDetails = await this.prisma.inventoryLot.findMany({
      where: { id: { in: lots.map((l) => l.lotId) } },
      include: { coffee_origins: true, receiving_records: true },
    });

    if (lotDetails.length !== lots.length) {
      throw new BadRequestException('One or more lot IDs are invalid');
    }

    // Verify all are GREEN coffee
    const nonGreenLots = lotDetails.filter((l) => l.type !== 'GREEN');
    if (nonGreenLots.length > 0) {
      throw new BadRequestException(
        `Cannot use non-green coffee lots: ${nonGreenLots.map((l) => l.lotNo).join(', ')}`,
      );
    }

    // Verify same-origin rule
    const wrongOriginLots = lotDetails.filter((l) => l.originId !== job.originId);
    if (wrongOriginLots.length > 0) {
      throw new BadRequestException(
        `All lots must be from origin: ${job.coffee_origins.name}. Invalid lots: ${wrongOriginLots.map((l) => `${l.lotNo} (${l.coffee_origins?.name})`).join(', ')}`,
      );
    }

    // Verify acceptance
    const unaccepted = lotDetails.filter((l) => l.receiving_records && l.receiving_records.status !== 'ACCEPTED');
    if (unaccepted.length > 0) {
      throw new BadRequestException(
        `Cannot allocate unaccepted coffee lots: ${unaccepted.map((l) => l.lotNo).join(', ')}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Release existing reservations if reassigning
      const existingAssignments = await tx.roastingJobLot.findMany({
        where: { roastingJobId: jobId },
      });

      if (existingAssignments.length > 0) {
        for (const assignment of existingAssignments) {
          await tx.inventoryLot.update({
            where: { id: assignment.inventoryLotId },
            data: {
              availableWeightKg: { increment: assignment.quantityKg },
              reservedWeightKg: { decrement: assignment.quantityKg },
            },
          });
        }
        await tx.roastingJobLot.deleteMany({ where: { roastingJobId: jobId } });
      }

      // Reserve newly assigned lots atomically
      const createdLots = [];
      for (let i = 0; i < lots.length; i++) {
        const reservationResult = await tx.inventoryLot.updateMany({
          where: {
            id: lots[i].lotId,
            availableWeightKg: { gte: lots[i].quantityKg },
          },
          data: {
            availableWeightKg: { decrement: lots[i].quantityKg },
            reservedWeightKg: { increment: lots[i].quantityKg },
          },
        });

        if (reservationResult.count === 0) {
          const currentLot = await tx.inventoryLot.findUnique({
            where: { id: lots[i].lotId },
            select: { lotNo: true, availableWeightKg: true, reservedWeightKg: true },
          });
          throw new BadRequestException(
            `Insufficient available inventory in lot ${currentLot?.lotNo || lots[i].lotId}. Required: ${lots[i].quantityKg} kg, Available: ${currentLot?.availableWeightKg || 0} kg.`,
          );
        }

        const created = await tx.roastingJobLot.create({
          data: {
            roastingJobId: jobId,
            inventoryLotId: lots[i].lotId,
            quantityKg: lots[i].quantityKg,
            sequence: i + 1,
          },
          include: {
            inventory_lots: { include: { coffee_origins: true } },
          },
        });
        createdLots.push(created);
      }

      return {
        success: true,
        message: 'Lots assigned and reserved successfully',
        assignedLots: createdLots.map((cl) => ({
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
   * Cancel a roasting job and atomically release all reserved green coffee.
   */
  async cancelRoastingJob(jobId: string) {
    const job = await this.prisma.roastingJob.findUnique({
      where: { id: jobId },
      include: {
        roasting_job_lots: { include: { inventory_lots: true } },
        roasting_batches: true,
      },
    });

    if (!job) throw new NotFoundException('Roasting job not found');
    if (job.status === 'COMPLETED') throw new BadRequestException('Cannot cancel completed roasting job');
    if (job.roasting_batches.some((b) => b.status === 'IN_PROGRESS' || b.status === 'COMPLETED')) {
      throw new BadRequestException('Cannot cancel job with active or completed batches');
    }

    return this.prisma.$transaction(async (tx) => {
      const statusUpdate = await tx.roastingJob.updateMany({
        where: {
          id: jobId,
          status: { notIn: ['CANCELLED', 'COMPLETED'] },
        },
        data: { status: 'CANCELLED' },
      });

      if (statusUpdate.count === 0) {
        const currentJob = await tx.roastingJob.findUnique({
          where: { id: jobId },
          select: { status: true, jobNo: true },
        });
        if (currentJob?.status === 'CANCELLED') {
          throw new BadRequestException(`Roasting job ${job.jobNo} has already been cancelled.`);
        }
        throw new BadRequestException('Cannot cancel roasting job');
      }

      // Release reserved inventory
      for (const assignment of job.roasting_job_lots) {
        await tx.inventoryLot.update({
          where: { id: assignment.inventoryLotId },
          data: {
            availableWeightKg: { increment: assignment.quantityKg },
            reservedWeightKg: { decrement: assignment.quantityKg },
          },
        });
      }

      await tx.roastingJobLot.deleteMany({ where: { roastingJobId: jobId } });

      const cancelledJob = await tx.roastingJob.findUnique({
        where: { id: jobId },
        include: { coffee_origins: true },
      });

      return {
        success: true,
        message: 'Roasting job cancelled and inventory released',
        job: {
          id: cancelledJob!.id,
          jobNo: cancelledJob!.jobNo,
          origin: cancelledJob!.coffee_origins.name,
          status: cancelledJob!.status,
        },
        releasedQuantityKg: job.roasting_job_lots.reduce((sum, l) => sum + l.quantityKg, 0),
      };
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  STATISTICS & UTILITIES
  // ═══════════════════════════════════════════════════════════

  async getStats() {
    const [completedBatches, activeBatches, scheduledJobs] = await Promise.all([
      this.prisma.roastingBatch.findMany({
        where: { status: 'COMPLETED' },
        select: { greenInputKg: true, roastedOutputKg: true, yieldPercent: true },
      }),
      this.prisma.roastingBatch.count({ where: { status: 'IN_PROGRESS' } }),
      this.prisma.roastingJob.count({ where: { status: 'SCHEDULED' } }),
    ]);

    const totalGreenUsed = completedBatches.reduce((s, b) => s + b.greenInputKg, 0);
    const totalRoasted = completedBatches.reduce((s, b) => s + (b.roastedOutputKg ?? 0), 0);
    const totalLossKg = Number((totalGreenUsed - totalRoasted).toFixed(2));
    const avgYield = completedBatches.length
      ? completedBatches.reduce((s, b) => s + (b.yieldPercent ?? 0), 0) / completedBatches.length
      : 0;
    const avgLossPercent = completedBatches.length && totalGreenUsed > 0
      ? Number(((totalLossKg / totalGreenUsed) * 100).toFixed(2))
      : 0;

    return {
      totalBatches: completedBatches.length,
      activeBatches,
      scheduledJobs,
      totalGreenUsed: Math.round(totalGreenUsed * 100) / 100,
      totalRoasted: Math.round(totalRoasted * 100) / 100,
      totalLossKg,
      avgYield: Math.round(avgYield * 10) / 10,
      avgLossPercent,
    };
  }

  private determineLowestGrade(grades: (string | null)[]): string | null {
    if (!grades || grades.length === 0) return null;
    const gradeOrder = ['SPECIALTY', 'PREMIUM', 'GRADE_1', 'GRADE_2', 'GRADE_3', 'BELOW_GRADE'];
    let lowestIndex = -1;
    for (const grade of grades) {
      if (grade) {
        const index = gradeOrder.indexOf(grade);
        if (index > lowestIndex) lowestIndex = index;
      }
    }
    return lowestIndex >= 0 ? gradeOrder[lowestIndex] : null;
  }
}

function b_status(status: string, greenInput: number, roastLossKg: number | null) {
  if (status === 'COMPLETED' && greenInput > 0 && roastLossKg !== null) {
    return Number(((roastLossKg / greenInput) * 100).toFixed(2));
  }
  return null;
}
