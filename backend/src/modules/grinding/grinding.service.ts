import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { CreateGrindingJobDto } from './dto/create-grinding-job.dto';
import { StartGrindingJobDto } from './dto/start-grinding-job.dto';
import { CompleteGrindingJobDto } from './dto/complete-grinding-job.dto';
import { RoastLevel } from '@prisma/client';

@Injectable()
export class GrindingService {
  constructor(private readonly prisma: PrismaService) {}

  // ═══════════════════════════════════════════════════════════
  //  METRICS & SUMMARY STATS
  // ═══════════════════════════════════════════════════════════

  async getStats() {
    const [
      totalJobs,
      scheduledJobs,
      inProgressJobs,
      completedJobs,
      cancelledJobs,
      completedAggregates,
      roastedLotsSummary,
      groundLotsSummary,
    ] = await Promise.all([
      this.prisma.grindingJob.count(),
      this.prisma.grindingJob.count({ where: { status: 'SCHEDULED' } }),
      this.prisma.grindingJob.count({ where: { status: 'IN_PROGRESS' } }),
      this.prisma.grindingJob.count({ where: { status: 'COMPLETED' } }),
      this.prisma.grindingJob.count({ where: { status: 'CANCELLED' } }),
      this.prisma.grindingJob.aggregate({
        where: { status: 'COMPLETED' },
        _sum: {
          actualInputKg: true,
          actualOutputKg: true,
          lossKg: true,
        },
        _avg: {
          yieldPercent: true,
          lossPercent: true,
        },
      }),
      this.prisma.inventoryLot.aggregate({
        where: { type: 'ROASTED', isActive: true },
        _sum: { availableWeightKg: true, totalWeightKg: true, reservedWeightKg: true },
        _count: { id: true },
      }),
      this.prisma.inventoryLot.aggregate({
        where: { type: 'GROUND', isActive: true },
        _sum: { availableWeightKg: true, totalWeightKg: true },
        _count: { id: true },
      }),
    ]);

    const totalRoastedBeansUsedKg = Number((completedAggregates._sum.actualInputKg || 0).toFixed(2));
    const totalGroundCoffeeProducedKg = Number((completedAggregates._sum.actualOutputKg || 0).toFixed(2));
    const totalGrindingLossKg = Number((completedAggregates._sum.lossKg || 0).toFixed(2));
    const avgGrindingYieldPercent = Number((completedAggregates._avg.yieldPercent || 0).toFixed(2));
    const avgGrindingLossPercent = Number((completedAggregates._avg.lossPercent || 0).toFixed(2));

    return {
      totalJobs,
      scheduledJobs,
      inProgressJobs,
      completedJobs,
      cancelledJobs,
      totalRoastedBeansUsedKg,
      totalGroundCoffeeProducedKg,
      totalGrindingLossKg,
      avgGrindingYieldPercent,
      avgGrindingLossPercent,
      roastedStock: {
        activeLots: roastedLotsSummary._count.id || 0,
        availableKg: Number((roastedLotsSummary._sum.availableWeightKg || 0).toFixed(2)),
        reservedKg: Number((roastedLotsSummary._sum.reservedWeightKg || 0).toFixed(2)),
        totalKg: Number((roastedLotsSummary._sum.totalWeightKg || 0).toFixed(2)),
      },
      groundStock: {
        activeLots: groundLotsSummary._count.id || 0,
        availableKg: Number((groundLotsSummary._sum.availableWeightKg || 0).toFixed(2)),
        totalKg: Number((groundLotsSummary._sum.totalWeightKg || 0).toFixed(2)),
      },
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  ELIGIBLE ROASTED LOTS (Strict Filtering)
  // ═══════════════════════════════════════════════════════════

  /**
   * Get eligible roasted coffee lots for grinding.
   * STRICT BUSINESS RULES:
   * 1. Only type: 'ROASTED'
   * 2. Must be active (isActive: true)
   * 3. Available weight > 0
   * 4. Filterable by originId (enforces single-origin rule)
   * 5. Filterable by roastLevel (enforces same roast level rule)
   */
  async getEligibleRoastedLots(originId?: string, roastLevel?: RoastLevel) {
    const where: any = {
      type: 'ROASTED',
      isActive: true,
      availableWeightKg: { gt: 0 },
      custodyStatus: 'ACCEPTED_BY_STOREKEEPER',
    };

    if (originId) {
      where.originId = originId;
    }
    if (roastLevel) {
      where.roastLevel = roastLevel;
    }

    return this.prisma.inventoryLot.findMany({
      where,
      orderBy: { createdAt: 'asc' }, // FIFO ordering
      include: {
        coffee_origins: true,
        warehouses: true,
        roasting_batch_output: {
          select: {
            id: true,
            batchNo: true,
            greenInputKg: true,
            roastedOutputKg: true,
            yieldPercent: true,
            roastLevel: true,
            completedAt: true,
            roasting_jobs: {
              select: {
                id: true,
                jobNo: true,
              },
            },
          },
        },
      },
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  QUERY GRINDING JOBS & DETAILS
  // ═══════════════════════════════════════════════════════════

  async findAll(query: PaginationDto & { status?: string; originId?: string; roastLevel?: RoastLevel; grindSize?: string }) {
    const { page = 1, limit = 20, search } = query;
    const skip = (page - 1) * limit;
    const where: any = {};

    if (query.status) where.status = query.status;
    if (query.originId) where.originId = query.originId;
    if (query.roastLevel) where.roastLevel = query.roastLevel;
    if (query.grindSize) where.grindSize = query.grindSize;
    if (search) {
      where.OR = [
        { jobNo: { contains: search, mode: 'insensitive' } },
        { grindSize: { contains: search, mode: 'insensitive' } },
        { coffee_origins: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.grindingJob.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          coffee_origins: true,
          machines: { select: { id: true, name: true, model: true, type: true, status: true } },
          users: { select: { id: true, name: true, email: true } },
          grinding_job_lots: {
            include: {
              inventory_lots: {
                select: {
                  id: true,
                  lotNo: true,
                  roastLevel: true,
                  grade: true,
                  totalWeightKg: true,
                  availableWeightKg: true,
                  reservedWeightKg: true,
                  warehouses: { select: { name: true, code: true } },
                },
              },
            },
            orderBy: { sequence: 'asc' },
          },
          output_lot: {
            select: {
              id: true,
              lotNo: true,
              type: true,
              roastLevel: true,
              totalWeightKg: true,
              availableWeightKg: true,
              warehouses: { select: { name: true, code: true } },
            },
          },
        },
      }),
      this.prisma.grindingJob.count({ where }),
    ]);

    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const job = await this.prisma.grindingJob.findUnique({
      where: { id },
      include: {
        coffee_origins: true,
        machines: true,
        users: { select: { id: true, name: true, email: true } },
        grinding_job_lots: {
          include: {
            inventory_lots: {
              include: {
                coffee_origins: true,
                warehouses: true,
                roasting_batch_output: {
                  include: {
                    roasting_jobs: {
                      include: {
                        roasting_job_lots: {
                          include: {
                            inventory_lots: {
                              include: {
                                receiving_records: {
                                  include: {
                                    suppliers: { select: { id: true, name: true, supplierId: true } },
                                    purchase_orders: { select: { id: true, orderNo: true } },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { sequence: 'asc' },
        },
        output_lot: {
          include: {
            coffee_origins: true,
            warehouses: true,
            inventory_ledger: {
              orderBy: { createdAt: 'desc' },
            },
          },
        },
      },
    });

    if (!job) throw new NotFoundException('Grinding job not found');
    return job;
  }

  // ═══════════════════════════════════════════════════════════
  //  5-TIER COMPLETE END-TO-END TRACEABILITY
  // ═══════════════════════════════════════════════════════════

  /**
   * Returns complete upstream genealogy for this grinding job:
   * Tier 5: Ground Coffee Lot
   * Tier 4: Grinding Job (machine, operator, loss %, yield %)
   * Tier 3: Roasted Coffee Lots
   * Tier 2: Roasting Batches
   * Tier 1: Green Coffee Lots, QC Inspections, Receiving Records, and Suppliers
   */
  async getTraceability(id: string) {
    const job: any = await this.findOne(id);

    const sourceLotsTraceability = job.grinding_job_lots.map((gjl: any) => {
      const rLot = gjl.inventory_lots;
      const rBatch = rLot.roasting_batch_output;
      const rJob = rBatch?.roasting_jobs;

      const greenLots = rJob?.roasting_job_lots?.map((rjl: any) => {
        const gLot = rjl.inventory_lots;
        const rec = gLot.receiving_records;
        return {
          greenLotId: gLot.id,
          greenLotNo: gLot.lotNo,
          allocatedToRoastKg: rjl.quantityKg,
          grade: gLot.grade,
          supplier: rec?.suppliers ? { id: rec.suppliers.id, name: rec.suppliers.name, supplierId: rec.suppliers.supplierId } : null,
          purchaseOrderNo: rec?.purchase_orders?.orderNo || null,
          receivingRecordId: rec?.id || null,
          grnNumber: rec?.grnNumber || null,
          qcStatus: rec?.status || null,
        };
      }) || [];

      return {
        grindingJobLotId: gjl.id,
        allocatedToGrindKg: gjl.allocatedKg,
        consumedInGrindKg: gjl.consumedKg,
        roastedLot: {
          id: rLot.id,
          lotNo: rLot.lotNo,
          origin: rLot.coffee_origins.name,
          originCode: rLot.coffee_origins.code,
          roastLevel: rLot.roastLevel,
          totalWeightKg: rLot.totalWeightKg,
          warehouse: rLot.warehouses.name,
        },
        roastingBatch: rBatch ? {
          id: rBatch.id,
          batchNo: rBatch.batchNo,
          greenInputKg: rBatch.greenInputKg,
          roastedOutputKg: rBatch.roastedOutputKg,
          yieldPercent: rBatch.yieldPercent,
          completedAt: rBatch.completedAt,
        } : null,
        greenLots,
      };
    });

    return {
      grindingJob: {
        id: job.id,
        jobNo: job.jobNo,
        status: job.status,
        origin: job.coffee_origins.name,
        roastLevel: job.roastLevel,
        grindSize: job.grindSize,
        machine: job.machines ? `${job.machines.name} (${job.machines.model || 'Standard'})` : null,
        operator: job.users?.name || null,
        plannedInputKg: job.plannedInputKg,
        actualInputKg: job.actualInputKg,
        actualOutputKg: job.actualOutputKg,
        lossKg: job.lossKg,
        yieldPercent: job.yieldPercent,
        lossPercent: job.lossPercent,
        completedAt: job.completedAt,
      },
      groundOutputLot: job.output_lot ? {
        id: job.output_lot.id,
        lotNo: job.output_lot.lotNo,
        type: job.output_lot.type,
        totalWeightKg: job.output_lot.totalWeightKg,
        availableWeightKg: job.output_lot.availableWeightKg,
        warehouse: job.output_lot.warehouses.name,
      } : null,
      sourceRoastedLotsCount: sourceLotsTraceability.length,
      sourceLotsTraceability,
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  JOB CREATION & MULTI-LOT ALLOCATION WITH RESERVATION
  // ═══════════════════════════════════════════════════════════

  /**
   * Create a grinding job and immediately reserve stock across source roasted lots.
   * STRICT BUSINESS RULES:
   * 1. Single Origin Rule: all allocated roasted lots must share the identical originId.
   * 2. Same Roast Level Rule: all allocated roasted lots must share the identical roastLevel.
   * 3. Available stock check: each lot's allocated quantity must not exceed availableWeightKg.
   * 4. Only 'ROASTED' lots may be allocated.
   * 5. Atomically reserve inventory: decrement availableWeightKg, increment reservedWeightKg.
   */
  async create(dto: CreateGrindingJobDto, userId?: string) {
    const plannedInputKg = Number(dto.plannedInputKg);
    if (!Number.isFinite(plannedInputKg) || plannedInputKg <= 0) {
      throw new BadRequestException('Planned input weight must be a positive number.');
    }

    if (!dto.lots || dto.lots.length === 0) {
      throw new BadRequestException('At least one roasted coffee inventory lot must be allocated for grinding.');
    }

    // Verify origin exists
    const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: dto.originId } });
    if (!origin) throw new BadRequestException(`Coffee origin ID "${dto.originId}" not found.`);

    // Verify machine if specified
    if (dto.machineId) {
      const machine = await this.prisma.machine.findUnique({ where: { id: dto.machineId } });
      if (!machine) throw new BadRequestException(`Machine ID "${dto.machineId}" not found.`);
    }

    // Load all requested lots
    const lotIds = dto.lots.map((l) => l.lotId);
    const sourceLots = await this.prisma.inventoryLot.findMany({
      where: { id: { in: lotIds } },
      include: { coffee_origins: true },
    });

    if (sourceLots.length !== lotIds.length) {
      throw new BadRequestException('One or more selected roasted coffee inventory lots could not be found.');
    }

    const lotMap = new Map(sourceLots.map((l) => [l.id, l]));

    // Validate each allocation against strict business rules
    let totalAllocatedKg = 0;
    for (const alloc of dto.lots) {
      const lot = lotMap.get(alloc.lotId);
      if (!lot) throw new BadRequestException(`Lot ${alloc.lotId} not found.`);

      const allocQty = Number(alloc.quantityKg);
      if (!Number.isFinite(allocQty) || allocQty <= 0) {
        throw new BadRequestException(`Allocation quantity for lot ${lot.lotNo} must be a positive number.`);
      }

      // Check type: only ROASTED coffee
      if (lot.type !== 'ROASTED') {
        throw new BadRequestException(
          `Lot ${lot.lotNo} has type "${lot.type}". Only ROASTED whole bean inventory lots can be used for grinding.`,
        );
      }

      if ((lot as any).custodyStatus && (lot as any).custodyStatus !== 'ACCEPTED_BY_STOREKEEPER') {
        throw new BadRequestException(
          `Lot ${lot.lotNo} is in custody status "${(lot as any).custodyStatus}" and cannot be ground until Storekeeper accepts receipt.`,
        );
      }

      // Check isActive
      if (!lot.isActive) {
        throw new BadRequestException(`Lot ${lot.lotNo} is inactive and cannot be allocated for production.`);
      }

      // Strict Single Origin Rule
      if (lot.originId !== dto.originId) {
        throw new BadRequestException(
          `Origin mismatch: Grinding batches cannot mix different coffee origins. Lot ${lot.lotNo} has origin "${lot.coffee_origins.name}" while this job requires "${origin.name}".`,
        );
      }

      // Strict Same Roast Level Rule
      if (lot.roastLevel !== dto.roastLevel) {
        throw new BadRequestException(
          `Roast level mismatch: Grinding batches cannot mix different roast levels. Lot ${lot.lotNo} is "${lot.roastLevel}" while this job is specified as "${dto.roastLevel}".`,
        );
      }

      // Available weight guard
      if (allocQty > lot.availableWeightKg) {
        throw new BadRequestException(
          `Allocation of ${allocQty} kg exceeds available stock (${lot.availableWeightKg} kg) for lot ${lot.lotNo}.`,
        );
      }

      totalAllocatedKg += allocQty;
    }

    if (Math.abs(totalAllocatedKg - plannedInputKg) > 0.05 && totalAllocatedKg < plannedInputKg) {
      throw new BadRequestException(
        `Total allocated roasted coffee (${totalAllocatedKg} kg) is less than the planned input weight (${plannedInputKg} kg). Please allocate sufficient stock.`,
      );
    }

    // Atomic transaction: reserve stock and create job
    return this.prisma.$transaction(async (tx) => {
      // 1. Atomic reservation updates
      for (const alloc of dto.lots) {
        const lot = lotMap.get(alloc.lotId)!;
        const res = await tx.inventoryLot.updateMany({
          where: {
            id: lot.id,
            availableWeightKg: { gte: alloc.quantityKg },
          },
          data: {
            availableWeightKg: { decrement: alloc.quantityKg },
            reservedWeightKg: { increment: alloc.quantityKg },
          },
        });

        if (res.count === 0) {
          const fresh = await tx.inventoryLot.findUnique({
            where: { id: lot.id },
            select: { lotNo: true, availableWeightKg: true },
          });
          throw new BadRequestException(
            `Concurrent reservation conflict on lot ${fresh?.lotNo || lot.id}. Available: ${fresh?.availableWeightKg || 0} kg, requested: ${alloc.quantityKg} kg.`,
          );
        }
      }

      // 2. Generate sequential Job Number
      const jobCount = await tx.grindingJob.count();
      const jobNo = `GRD-JOB-${new Date().getFullYear()}-${String(jobCount + 1).padStart(4, '0')}`;

      // 3. Create Grinding Job
      const job = await tx.grindingJob.create({
        data: {
          jobNo,
          originId: dto.originId,
          roastLevel: dto.roastLevel,
          grindSize: dto.grindSize || 'DRIP_FILTER',
          machineId: dto.machineId || null,
          assignedOperatorId: dto.assignedOperatorId || userId || null,
          plannedInputKg,
          scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : new Date(),
          status: 'SCHEDULED',
          notes: dto.notes || null,
        },
      });

      // 4. Create Grinding Job Lots (ordered sequence)
      for (let i = 0; i < dto.lots.length; i++) {
        const alloc = dto.lots[i];
        await tx.grindingJobLot.create({
          data: {
            grindingJobId: job.id,
            inventoryLotId: alloc.lotId,
            allocatedKg: alloc.quantityKg,
            sequence: i + 1,
          },
        });
      }

      return job;
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  START GRINDING JOB
  // ═══════════════════════════════════════════════════════════

  async startJob(id: string, dto?: StartGrindingJobDto, userId?: string) {
    const job = await this.prisma.grindingJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Grinding job not found');

    if (job.status !== 'SCHEDULED' && job.status !== 'IN_PROGRESS') {
      throw new BadRequestException(`Cannot start grinding job in status "${job.status}".`);
    }

    if (dto?.machineId) {
      const machine = await this.prisma.machine.findUnique({ where: { id: dto.machineId } });
      if (!machine) throw new BadRequestException(`Machine ID "${dto.machineId}" not found.`);
    }

    return this.prisma.grindingJob.update({
      where: { id },
      data: {
        status: 'IN_PROGRESS',
        startedAt: job.startedAt || new Date(),
        machineId: dto?.machineId || job.machineId,
        grindSize: dto?.grindSize || job.grindSize,
        assignedOperatorId: dto?.assignedOperatorId || job.assignedOperatorId || userId || null,
        notes: dto?.notes ? (job.notes ? `${job.notes}\n${dto.notes}` : dto.notes) : job.notes,
      },
      include: {
        coffee_origins: true,
        machines: true,
        users: { select: { id: true, name: true, email: true } },
      },
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  COMPLETE GRINDING JOB (Physical Deduction, Yield/Loss, Ground Lot)
  // ═══════════════════════════════════════════════════════════

  /**
   * Complete grinding job:
   * 1. Validate actual output weight: must be > 0 and <= actual input weight.
   * 2. Compute accurate Grinding Loss (kg) and Grinding Yield (%) from actual measurements.
   * 3. Atomically consume roasted coffee from assigned source lots via FIFO.
   * 4. Deduct totalWeightKg (physical) and reservedWeightKg (reservation).
   * 5. Record InventoryLedger entry ('OUT') for each roasted lot.
   * 6. Register ground coffee output lot ('GROUND') in Ground Coffee Store (WH-GROUND).
   * 7. Record InventoryLedger entry ('IN') for ground coffee.
   * 8. Link outputLot to job and mark status COMPLETED.
   */
  async completeJob(id: string, dto: CompleteGrindingJobDto) {
    const job = await this.prisma.grindingJob.findUnique({
      where: { id },
      include: {
        coffee_origins: true,
        grinding_job_lots: {
          include: {
            inventory_lots: {
              include: {
                coffee_origins: true,
              },
            },
          },
          orderBy: { sequence: 'asc' }, // FIFO
        },
      },
    });

    if (!job) throw new NotFoundException('Grinding job not found');
    if (job.status === 'COMPLETED') throw new BadRequestException('Grinding job is already completed.');
    if (job.status === 'CANCELLED') throw new BadRequestException('Cannot complete a cancelled grinding job.');

    const actualInputKg = dto.actualInputKg ? Number(dto.actualInputKg) : job.plannedInputKg;
    if (!Number.isFinite(actualInputKg) || actualInputKg <= 0) {
      throw new BadRequestException('Actual roasted coffee input weight must be a positive number.');
    }

    const actualOutputKg = Number(dto.actualOutputKg);
    if (!Number.isFinite(actualOutputKg) || actualOutputKg <= 0) {
      throw new BadRequestException('Actual ground coffee output weight must be a positive number.');
    }

    // STRICT PHYSICAL INVENTORY RULE: output cannot exceed input
    if (actualOutputKg > actualInputKg) {
      throw new BadRequestException(
        `Ground coffee output weight (${actualOutputKg} kg) cannot exceed roasted whole bean input weight (${actualInputKg} kg). Grinding operations inherently experience retention, fines loss, and chaff separation.`,
      );
    }

    // Accurate production metrics based on real recorded values
    const lossKg = Number((actualInputKg - actualOutputKg).toFixed(2));
    const yieldPercent = Number(((actualOutputKg / actualInputKg) * 100).toFixed(2));
    const lossPercent = Number(((lossKg / actualInputKg) * 100).toFixed(2));

    // Resolve destination warehouse (defaults to WH-GROUND)
    let targetWarehouseId = dto.warehouseId;
    if (!targetWarehouseId) {
      const groundWh = await this.prisma.warehouse.findFirst({
        where: {
          OR: [
            { code: 'WH-GROUND' },
            { type: 'GROUND_COFFEE' },
          ],
        },
      });
      targetWarehouseId = groundWh?.id;
    }
    if (!targetWarehouseId) {
      const anyWh = await this.prisma.warehouse.findFirst();
      targetWarehouseId = anyWh?.id;
    }
    if (!targetWarehouseId) {
      throw new BadRequestException('No suitable warehouse found for ground coffee output registration.');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Atomic status claim: prevents concurrent double-completion
      const statusUpdate = await tx.grindingJob.updateMany({
        where: {
          id,
          status: { not: 'COMPLETED' },
        },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          actualInputKg,
          actualOutputKg,
          lossKg,
          yieldPercent,
          lossPercent,
          notes: dto.notes ? (job.notes ? `${job.notes}\n${dto.notes}` : dto.notes) : job.notes,
        },
      });

      if (statusUpdate.count === 0) {
        throw new BadRequestException(`Grinding job ${job.jobNo} has already been completed by another request.`);
      }

      // 2. Deduct roasted coffee inventory using FIFO from assigned source lots
      const jobLots = job.grinding_job_lots;
      if (!jobLots || jobLots.length === 0) {
        throw new BadRequestException('No inventory lots assigned to this grinding job.');
      }

      let remainingToDeduct = actualInputKg;
      const deductionDetails: { lotNo: string; lotId: string; quantityKg: number; origin: string }[] = [];

      for (const jobLot of jobLots) {
        if (remainingToDeduct <= 0) break;

        const lot = jobLot.inventory_lots;
        const deductQty = Math.min(remainingToDeduct, jobLot.allocatedKg, lot.reservedWeightKg);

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

          // Record consumedKg on grinding_job_lots
          await tx.grindingJobLot.update({
            where: { id: jobLot.id },
            data: { consumedKg: deductQty },
          });

          const updatedLot = await tx.inventoryLot.findUnique({
            where: { id: lot.id },
            select: { totalWeightKg: true },
          });

          // Ledger entry: Roasted coffee consumption
          await tx.inventoryLedger.create({
            data: {
              lotId: lot.id,
              type: 'OUT',
              quantity: deductQty,
              balanceAfter: updatedLot!.totalWeightKg,
              reference: `Grinding Job: ${job.jobNo}`,
              notes: `Roasted beans ground into ${job.grindSize || 'DRIP_FILTER'}. Origin: ${lot.coffee_origins.name}, Roast: ${job.roastLevel}, Loss: ${lossKg} kg (${lossPercent}%)`,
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
          `Insufficient reserved roasted coffee inventory. Still need ${remainingToDeduct.toFixed(2)} kg. Verify job allocation.`,
        );
      }

      // 3. Create ground coffee inventory lot
      const outputLotCount = await tx.inventoryLot.count();
      const outputLotNo = `GRD-${new Date().getFullYear()}-${String(outputLotCount + 1).padStart(4, '0')}`;

      const outputLot = await tx.inventoryLot.create({
        data: {
          lotNo: outputLotNo,
          originId: job.originId,
          warehouseId: targetWarehouseId!,
          type: 'GROUND',
          roastLevel: job.roastLevel,
          totalWeightKg: actualOutputKg,
          availableWeightKg: actualOutputKg,
          reservedWeightKg: 0,
          isActive: true,
          notes: `Ground coffee (${job.grindSize || 'DRIP_FILTER'}) produced from grinding job ${job.jobNo}. Input: ${actualInputKg} kg, Output: ${actualOutputKg} kg, Yield: ${yieldPercent}%, Loss: ${lossKg} kg (${lossPercent}%). Source roasted lots: ${deductionDetails.map((d) => d.lotNo).join(', ')}`,
        },
      });

      // 4. Create inventory ledger entry for ground coffee addition
      await tx.inventoryLedger.create({
        data: {
          lotId: outputLot.id,
          type: 'IN',
          quantity: actualOutputKg,
          balanceAfter: actualOutputKg,
          reference: `Grinding Job: ${job.jobNo}`,
          notes: `Ground coffee registered in warehouse. Grind size: ${job.grindSize || 'DRIP_FILTER'}`,
        },
      });

      // 5. Link output lot to grinding job
      await tx.grindingJob.update({
        where: { id },
        data: { outputLotId: outputLot.id },
      });

      return {
        jobId: job.id,
        jobNo: job.jobNo,
        status: 'COMPLETED',
        grindSize: job.grindSize || 'DRIP_FILTER',
        actualInputKg,
        actualOutputKg,
        lossKg,
        yieldPercent,
        lossPercent,
        outputLot: {
          id: outputLot.id,
          lotNo: outputLot.lotNo,
          totalWeightKg: outputLot.totalWeightKg,
          type: outputLot.type,
          warehouseId: outputLot.warehouseId,
        },
        consumedLots: deductionDetails,
      };
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  CANCEL JOB & RELEASE RESERVED STOCK
  // ═══════════════════════════════════════════════════════════

  async cancelJob(id: string) {
    const job = await this.prisma.grindingJob.findUnique({
      where: { id },
      include: { grinding_job_lots: true },
    });

    if (!job) throw new NotFoundException('Grinding job not found');
    if (job.status === 'COMPLETED') {
      throw new BadRequestException('Cannot cancel an already completed grinding job.');
    }
    if (job.status === 'CANCELLED') {
      throw new BadRequestException('Grinding job is already cancelled.');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Mark status CANCELLED
      await tx.grindingJob.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });

      // 2. Atomically release reserved stock
      for (const jobLot of job.grinding_job_lots) {
        await tx.inventoryLot.update({
          where: { id: jobLot.inventoryLotId },
          data: {
            availableWeightKg: { increment: jobLot.allocatedKg },
            reservedWeightKg: { decrement: jobLot.allocatedKg },
          },
        });
      }

      return { success: true, message: `Grinding job ${job.jobNo} cancelled and stock reservations released.` };
    });
  }
}
