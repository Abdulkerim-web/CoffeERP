import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReceivingDto } from './dto/create-receiving.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class ReceivingService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateReceivingDto) {
    const count = await this.prisma.receivingRecord.count();
    const grnNo = `GRN-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    const netWeightKg = dto.grossWeightKg - (dto.tare ?? 0);
    return this.prisma.receivingRecord.create({
      data: { grnNo, ...dto, netWeightKg },
      include: { suppliers: { select: { name: true } }, purchase_orders: { select: { orderNo: true } } },
    });
  }

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.receivingRecord.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { suppliers: { select: { name: true } }, quality_inspections: { select: { result: true } } },
      }),
      this.prisma.receivingRecord.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const record = await this.prisma.receivingRecord.findUnique({
      where: { id },
      include: {
        suppliers: true,
        purchase_orders: true,
        quality_inspections: true,
        inventory_lots: true,
      },
    });
    if (!record) throw new NotFoundException('Receiving record not found.');
    return record;
  }

  async confirm(id: string, originId: string, warehouseId: string) {
    const record = await this.findOne(id);
    
    // MANDATORY QC GATE: Check for quality inspection
    if (!record.quality_inspections) {
      throw new BadRequestException(
        'Quality inspection is mandatory before confirmation. Please complete QC inspection first.'
      );
    }

    const inspection = record.quality_inspections;

    // Verify inspection is finalized
    if (inspection.result === 'PENDING') {
      throw new BadRequestException(
        'Quality inspection is still pending. Please finalize the inspection before confirming GRN.'
      );
    }

    // Verify inspection passed
    if (inspection.result === 'REJECTED') {
      throw new BadRequestException(
        'Cannot confirm GRN with failed quality inspection. This shipment must be returned to the supplier.'
      );
    }

    // Verify inspection result is PASSED
    if (inspection.result !== 'PASSED') {
      throw new BadRequestException(
        `Invalid inspection result: ${inspection.result}. Expected PASSED.`
      );
    }

    // Additional validation: verify status
    if (record.status !== 'PENDING') {
      throw new BadRequestException('Only pending GRNs can be confirmed.');
    }

    // All QC gates passed - proceed with confirmation
    const count = await this.prisma.inventoryLot.count();
    const lotNo = `LOT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    return this.prisma.$transaction(async (tx) => {
      // Update receiving record status
      await tx.receivingRecord.update({ 
        where: { id }, 
        data: { status: 'CONFIRMED', confirmedAt: new Date() } 
      });

      // Create green coffee inventory lot
      const lot = await tx.inventoryLot.create({
        data: {
          lotNo, 
          originId, 
          warehouseId,
          receivingRecordId: id,
          type: 'GREEN',
          grade: inspection.grade, // Preserve QC grade
          totalWeightKg: record.netWeightKg,
          availableWeightKg: record.netWeightKg,
          moisturePercent: record.moisturePercent,
          notes: `QC Inspection: ${inspection.inspectionNo} - Result: PASSED`,
        },
      });

      // Create inventory ledger entry
      await tx.inventoryLedger.create({
        data: {
          lotId: lot.id, 
          type: 'IN',
          quantity: record.netWeightKg,
          balanceAfter: record.netWeightKg,
          reference: `${record.grnNo} | QC: ${inspection.inspectionNo}`,
          notes: `Green coffee received from ${record.suppliers.name} after passing quality inspection`,
        },
      });

      return lot;
    });
  }

  async reject(id: string, reason: string) {
    const record = await this.findOne(id);
    
    if (record.status !== 'PENDING') {
      throw new BadRequestException('Only pending GRNs can be rejected.');
    }

    // Check if there's a failed quality inspection
    const hasFailedInspection = record.quality_inspections && 
                                 record.quality_inspections.result === 'REJECTED';

    return this.prisma.$transaction(async (tx) => {
      // Update receiving record to rejected status
      const rejectedRecord = await tx.receivingRecord.update({
        where: { id },
        data: { 
          status: 'REJECTED', 
          rejectedAt: new Date(), 
          rejectionReason: reason 
        },
      });

      // If rejection is due to failed QC, automatically create supplier return
      if (hasFailedInspection && record.quality_inspections) {
        const returnCount = await tx.supplierReturn.count();
        const returnNo = `RET-${new Date().getFullYear()}-${String(returnCount + 1).padStart(3, '0')}`;

        await tx.supplierReturn.create({
          data: {
            returnNo,
            supplierId: record.supplierId,
            qualityInspectionId: record.quality_inspections.id,
            quantityKg: record.netWeightKg,
            reason: `Failed quality inspection. ${reason}`,
            status: 'INITIATED',
            notes: `Automatic return created from rejected GRN: ${record.grnNo}`,
          },
        });
      }

      return rejectedRecord;
    });
  }

  /**
   * Check QC status for a receiving record
   * Returns comprehensive information about QC readiness
   */
  async checkQcStatus(id: string) {
    const record = await this.findOne(id);

    const hasInspection = !!record.quality_inspections;
    const inspectionResult = record.quality_inspections?.result || 'NOT_STARTED';
    const canConfirm = hasInspection && inspectionResult === 'PASSED';
    const mustReturn = hasInspection && inspectionResult === 'REJECTED';

    return {
      grnNo: record.grnNo,
      status: record.status,
      hasInspection,
      inspectionResult,
      canConfirm,
      mustReturn,
      inspection: record.quality_inspections || null,
      message: this.getQcStatusMessage(hasInspection, inspectionResult),
    };
  }

  private getQcStatusMessage(hasInspection: boolean, result: string): string {
    if (!hasInspection) {
      return 'Quality inspection required before confirmation';
    }
    if (result === 'PENDING') {
      return 'Quality inspection in progress - awaiting result';
    }
    if (result === 'PASSED') {
      return 'Quality inspection passed - ready for confirmation';
    }
    if (result === 'REJECTED') {
      return 'Quality inspection failed - shipment must be returned to supplier';
    }
    return 'Unknown inspection status';
  }
}
