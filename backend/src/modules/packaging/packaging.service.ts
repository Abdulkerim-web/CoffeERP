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
      // 1. Deduct roasted coffee inventory
      // PHASE 2 FIX: Packaging consumes UNRESERVED roasted coffee
      // Unlike roasting (which consumes reserved GREEN), packaging gets ROASTED from 
      // the roasting batch output, which is not reserved until it becomes PACKED
      const requiredWeight = job.totalWeightKg;

      // Verify sufficient physical inventory
      if (roastedLot.totalWeightKg < requiredWeight) {
        throw new BadRequestException(
          `Insufficient roasted coffee in lot ${roastedLot.lotNo}. ` +
          `Total: ${roastedLot.totalWeightKg} kg, Required: ${requiredWeight} kg`
        );
      }

      // Verify sufficient available inventory (not reserved for other operations)
      if (roastedLot.availableWeightKg < requiredWeight) {
        throw new BadRequestException(
          `Insufficient available roasted coffee in lot ${roastedLot.lotNo}. ` +
          `Available: ${roastedLot.availableWeightKg} kg, Required: ${requiredWeight} kg. ` +
          `Some inventory may be reserved for other packing jobs or customer orders.`
        );
      }

      // PHASE 2 FIX: Consume physical AND available inventory
      // Note: Packaging uses UNRESERVED inventory, unlike roasting which uses RESERVED
      await tx.inventoryLot.update({
        where: { id: roastedLot.id },
        data: { 
          totalWeightKg: { decrement: requiredWeight },      // Physical consumption
          availableWeightKg: { decrement: requiredWeight },  // Available consumption
          // reservedWeightKg NOT MODIFIED - input is not reserved for packaging
        },
      });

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

      // 4. Update packing job status
      const updatedJob = await tx.packingJob.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          notes: data.notes,
        },
        include: {
          roasting_batches: true,
          package_sizes: true,
          users: { select: { name: true } },
        },
      });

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