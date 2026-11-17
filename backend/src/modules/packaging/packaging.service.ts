import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class PackagingService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.packingJob.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          roasting_batches: { include: { roasting_jobs: { include: { inventory_lots: { include: { coffee_origins: true } } } } } },
          package_sizes: true,
          users: { select: { name: true } },
        },
      }),
      this.prisma.packingJob.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async getPackageSizes() {
    return this.prisma.packageSize.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
  }

  async create(data: any, storekeeperById: string) {
    const count = await this.prisma.packingJob.count();
    const jobNo = `PKJ-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.packingJob.create({
      data: { jobNo, storekeeperById, ...data },
      include: { package_sizes: true },
    });
  }

  async updateStatus(id: string, status: string) {
    const job = await this.prisma.packingJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Packing job not found');
    return this.prisma.packingJob.update({
      where: { id },
      data: {
        status,
        ...(status === 'IN_PROGRESS' && { startedAt: new Date() }),
        ...(status === 'COMPLETED' && { completedAt: new Date() }),
      },
    });
  }

  async getStats() {
    const jobs = await this.prisma.packingJob.findMany();
    return {
      total: jobs.length,
      pending: jobs.filter((j: any) => j.status === 'PENDING').length,
      inProgress: jobs.filter((j: any) => j.status === 'IN_PROGRESS').length,
      completed: jobs.filter((j: any) => j.status === 'COMPLETED').length,
      totalWeightKg: jobs.reduce((s: number, j: any) => s + j.totalWeightKg, 0),
    };
  }

  /**
   * Complete packaging job with inventory integration
   * Creates finished goods inventory lot
   */
  async complete(id: string, data: { warehouseId: string; notes?: string }) {
    const job = await this.prisma.packingJob.findUnique({
      where: { id },
      include: {
        roasting_batches: {
          include: {
            output_lot: {
              include: {
                coffee_origins: true,
              },
            },
          },
        },
        package_sizes: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Packing job not found');
    }

    // PHASE 3: Pre-check for better error messages (non-critical race)
    if (job.status === 'COMPLETED') {
      throw new BadRequestException('Packing job already completed');
    }

    // Get the roasted output lot from the roasting batch
    const roastedLot = job.roasting_batches.output_lot;

    if (!roastedLot) {
      throw new BadRequestException(
        'No output lot found for the roasting batch. Please complete the roasting batch first.'
      );
    }

    // Packaging typically has 99-100% yield (minimal loss - mostly packaging)
    const expectedYield = 99.5;
    const minYield = 98.0;
    const actualYield = (job.totalWeightKg / job.totalWeightKg) * 100; // Packaging uses all input
    const isAbnormalLoss = actualYield < minYield;

    return this.prisma.$transaction(async (tx) => {
      // PHASE 3: Atomic job status claim - only one request can succeed
      const statusUpdate = await tx.packingJob.updateMany({
        where: {
          id: id,
          status: { not: 'COMPLETED' },  // Guard: must not be completed
        },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          notes: data.notes,
        },
      });

      // Verify this request won the race
      if (statusUpdate.count === 0) {
        throw new BadRequestException(
          `Packing job ${job.jobNo} has already been completed by another request.`
        );
      }

      // 1. Deduct roasted coffee inventory
      // PHASE 2 FIX: Packaging consumes UNRESERVED roasted coffee
      // Unlike roasting (which consumes reserved GREEN), packaging gets ROASTED from 
      // the roasting batch output, which is not reserved until it becomes PACKED
      const requiredWeight = job.totalWeightKg;

      // PHASE 3: Conditional atomic inventory consumption
      // Prevents TOCTOU race - verify sufficient inventory IN the WHERE clause
      const updateResult = await tx.inventoryLot.updateMany({
        where: {
          id: roastedLot.id,
          totalWeightKg: { gte: requiredWeight },      // Guard: sufficient physical
          availableWeightKg: { gte: requiredWeight },  // Guard: sufficient available
        },
        data: { 
          totalWeightKg: { decrement: requiredWeight },      // Physical consumption
          availableWeightKg: { decrement: requiredWeight },  // Available consumption
        },
      });

      // Verify update succeeded (count will be 0 if guards failed)
      if (updateResult.count === 0) {
        // Re-read lot to provide detailed error
        const currentLot = await tx.inventoryLot.findUnique({
          where: { id: roastedLot.id },
          select: { 
            lotNo: true, 
            totalWeightKg: true, 
            availableWeightKg: true 
          },
        });

        if (!currentLot) {
          throw new BadRequestException(
            `Inventory lot ${roastedLot.lotNo} not found after update. Transaction aborted.`
          );
        }

        throw new BadRequestException(
          `Insufficient roasted coffee in lot ${currentLot.lotNo}. ` +
          `Required: ${requiredWeight} kg. ` +
          `Physical: ${currentLot.totalWeightKg} kg, Available: ${currentLot.availableWeightKg} kg. ` +
          `Inventory may have been concurrently consumed or reserved by another operation.`
        );
      }

      // Get updated lot to record correct physical balance in ledger
      const updatedInput = await tx.inventoryLot.findUnique({
        where: { id: roastedLot.id },
        select: { totalWeightKg: true },
      });

      if (!updatedInput) {
        throw new BadRequestException(
          `Inventory lot ${roastedLot.lotNo} not found after update. Transaction aborted.`
        );
      }

      // PHASE 2 FIX: Ledger balanceAfter must reflect physical inventory (totalWeightKg)
      await tx.inventoryLedger.create({
        data: {
          lotId: roastedLot.id,
          type: 'OUT',
          quantity: requiredWeight,
          balanceAfter: updatedInput.totalWeightKg,  // FIXED: Physical balance, not available
          reference: `Packing Job: ${job.jobNo}`,
          notes: `Roasted coffee consumed in packaging. Package: ${job.package_sizes.name}, Quantity: ${job.quantity} units`,
        },
      });

      // 2. Create finished goods (PACKED) inventory lot
      const outputLotCount = await tx.inventoryLot.count();
      const outputLotNo = `LOT-${new Date().getFullYear()}-${String(outputLotCount + 1).padStart(4, '0')}`;

      const finishedGoodsLot = await tx.inventoryLot.create({
        data: {
          lotNo: outputLotNo,
          originId: roastedLot.originId,
          warehouseId: data.warehouseId,
          type: 'PACKED', // Finished goods
          roastLevel: roastedLot.roastLevel, // Preserve roast level
          grade: roastedLot.grade, // Preserve grade
          totalWeightKg: job.totalWeightKg,
          availableWeightKg: job.totalWeightKg,
          notes: `Packaged from job ${job.jobNo}. Package: ${job.package_sizes.name} (${job.package_sizes.weightKg}kg), Quantity: ${job.quantity} units. Input: ${roastedLot.lotNo}`,
        },
      });

      // 3. Create ledger entry for finished goods addition
      await tx.inventoryLedger.create({
        data: {
          lotId: finishedGoodsLot.id,
          type: 'IN',
          quantity: job.totalWeightKg,
          balanceAfter: job.totalWeightKg,
          reference: `Packing Job: ${job.jobNo}`,
          notes: `Finished goods produced. Package: ${job.package_sizes.name}, ${job.quantity} units × ${job.package_sizes.weightKg}kg`,
        },
      });

      // 4. Read updated job for response (status already set above)
      const updatedJob = await tx.packingJob.findUnique({
        where: { id },
        include: {
          roasting_batches: true,
          package_sizes: true,
          users: { select: { name: true } },
        },
      });

      if (!updatedJob) {
        throw new BadRequestException('Packing job not found after completion');
      }

      // 5. Create notification if needed (unlikely for packaging, but included for consistency)
      if (isAbnormalLoss) {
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
              title: 'Packaging Issue Detected',
              message: `Packing job ${job.jobNo} has potential issues. Package: ${job.package_sizes.name}, Quantity: ${job.quantity}. Requires investigation.`,
              entityType: 'packing_job',
              entityId: id,
            },
          });
        }
      }

      return {
        success: true,
        job: updatedJob,
        finishedGoodsLot: {
          id: finishedGoodsLot.id,
          lotNo: finishedGoodsLot.lotNo,
          weightKg: job.totalWeightKg,
          type: 'PACKED',
          packageType: job.package_sizes.name,
          units: job.quantity,
        },
        inputLot: {
          lotNo: roastedLot.lotNo,
          quantityUsed: requiredWeight,
        },
        message: 'Packaging completed successfully. Finished goods lot created.',
      };
    });
  }
}