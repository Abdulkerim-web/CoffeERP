
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReceivingDto } from './dto/create-receiving.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class ReceivingService {
  constructor(private readonly prisma: PrismaService) { }

  async create(dto: CreateReceivingDto) {
    if (!dto.purchaseOrderId) {
      throw new BadRequestException(
        'A purchase order is required. Physical receiving must be recorded against the official PO so supplier and origin stay linked.',
      );
    }

    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id: dto.purchaseOrderId },
      include: {
        purchase_requests: { select: { originId: true, requestNo: true } },
        receiving_records: { select: { netWeightKg: true, acceptedWeightKg: true, status: true, createdAt: true, grnNo: true } },
      },
    });

    if (!po) {
      throw new NotFoundException('Purchase Order not found.');
    }

    if (dto.supplierId !== po.supplierId) {
      throw new BadRequestException(
        'Supplier mismatch: The supplier does not match the Purchase Order supplier. ' +
        'Receiving must be recorded against the correct supplier.',
      );
    }

    const originId = po.purchase_requests?.originId;
    if (!originId) {
      throw new BadRequestException(
        `Purchase order ${po.orderNo} has no coffee origin. Correct the purchase request before recording this delivery.`,
      );
    }

    if (!['SENT', 'PARTIALLY_RECEIVED'].includes(po.status)) {
      throw new BadRequestException(
        `Purchase Order is in '${po.status}' status and cannot receive deliveries. ` +
        'Only SENT or PARTIALLY_RECEIVED POs can accept goods.',
      );
    }

    const recentDuplicate = po.receiving_records.find(
      (r) => ['HOLDING', 'PENDING'].includes(r.status) && r.createdAt.getTime() >= Date.now() - 60000,
    );
    if (recentDuplicate) {
      throw new BadRequestException(
        `Duplicate submission detected: GRN ${recentDuplicate.grnNo} was just created ` +
        `for this PO ${po.orderNo}. Please wait before submitting again or verify the existing record.`,
      );
    }

    const count = await this.prisma.receivingRecord.count();
    const grnNo = `GRN-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    const netWeightKg = dto.grossWeightKg - (dto.tare ?? 0);
    if (netWeightKg <= 0) {
      throw new BadRequestException('Net weight must be greater than zero. Check gross weight and tare.');
    }

    // Build response with over-delivery warning if applicable
    let overDeliveryWarning: string | null = null;

    if (dto.purchaseOrderId) {
      const po = await this.prisma.purchaseOrder.findUnique({
        where: { id: dto.purchaseOrderId },
        include: { receiving_records: { select: { netWeightKg: true, acceptedWeightKg: true, status: true } } },
      });

      if (po) {
        const confirmedQty = po.receiving_records
          .filter(r => ['ACCEPTED', 'CONFIRMED'].includes(r.status))
          .reduce((sum, r) => sum + (r.acceptedWeightKg || r.netWeightKg), 0);
        const pendingQty = po.receiving_records
          .filter(r => ['HOLDING', 'PENDING', 'AWAITING_ACCEPTANCE'].includes(r.status))
          .reduce((sum, r) => sum + r.netWeightKg, 0);
        const remainingQty = Math.max(0, po.quantityKg - confirmedQty);

        if (netWeightKg > remainingQty) {
          overDeliveryWarning =
            `Over-delivery: Receiving ${netWeightKg.toLocaleString()} kg but only ` +
            `${remainingQty.toLocaleString()} kg remaining on PO. ` +
            `Total pending: ${(pendingQty + netWeightKg).toLocaleString()} kg.`;
        }
      }
    }

    const record = await this.prisma.receivingRecord.create({
      data: {
        grnNo,
        supplierId: po.supplierId,
        purchaseOrderId: po.id,
        originId,
        numberOfBags: dto.numberOfBags,
        grossWeightKg: dto.grossWeightKg,
        tare: dto.tare ?? 0,
        moisturePercent: dto.moisturePercent ?? 0,
        netWeightKg,
        truckNo: dto.truckNo,
        driverName: dto.driverName,
        notes: dto.notes,
        status: 'HOLDING',
      },
      include: {
        suppliers: { select: { name: true } },
        purchase_orders: { select: { orderNo: true } },
        coffee_origins: { select: { id: true, name: true } },
      },
    });

    // === PO STATUS UPDATE: Set to PARTIALLY_RECEIVED ===
    if (dto.purchaseOrderId) {
      await this.prisma.purchaseOrder.update({
        where: { id: dto.purchaseOrderId },
        data: { status: 'PARTIALLY_RECEIVED' },
      });
    }
    // === NOTIFY QC OFFICERS about new GRN ===
    await this.notifyQCOfficers(record);

    return {
      ...record,
      ...(overDeliveryWarning && { warning: overDeliveryWarning }),
    };
  }

  /**
   * Notify QC officers about a new GRN awaiting inspection
   */
  private async notifyQCOfficers(record: any) {
    try {
      const qcOfficers = await this.prisma.user.findMany({
        where: { role: 'QUALITY_INSPECTOR', status: 'ACTIVE' },
        select: { id: true },
      });

      for (const qc of qcOfficers) {
        await this.prisma.notification.create({
          data: {
            userId: qc.id,
            type: 'QC_UPDATE' as any,
            title: 'New Delivery Awaiting Inspection 📥',
            message: `${record.grnNo}: ${record.netWeightKg?.toLocaleString() || '?'} kg received from ${record.suppliers?.name || 'supplier'}. ${record.purchase_orders?.orderNo ? `PO: ${record.purchase_orders.orderNo}` : 'No PO linked.'}`,
            entityType: 'receiving_record',
            entityId: record.id,
          },
        });
      }
    } catch {
      // Non-critical — don't fail GRN creation
    }
  }

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.receivingRecord.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          suppliers: { select: { name: true } },
          quality_inspections: { select: { result: true, grade: true, inspectionNo: true } },
          purchase_orders: { select: { orderNo: true, quantityKg: true, status: true } },
        },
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
        purchase_orders: {
          include: {
            purchase_requests: {
              include: {
                coffee_origins: true,
              },
            },
          },
        },
        quality_inspections: true,
        inventory_lots: true,
      },
    });
    if (!record) throw new NotFoundException('Receiving record not found.');
    return record;
  }

  async confirm(id: string, warehouseId: string) {
    const record = await this.findOne(id);

    if (!record.quality_inspections) {
      throw new BadRequestException('Quality inspection is mandatory before final receiving acceptance.');
    }

    const inspection = record.quality_inspections;
    if (inspection.result === 'PENDING') {
      throw new BadRequestException('Quality inspection is still pending. The Storekeeper cannot confirm before QC finalizes.');
    }
    if (inspection.result === 'REJECTED') {
      throw new BadRequestException('Rejected coffee cannot be accepted into usable inventory.');
    }
    if (!['PASSED', 'PARTIAL'].includes(inspection.result)) {
      throw new BadRequestException(`Invalid QC result '${inspection.result}'.`);
    }
    if (!['AWAITING_ACCEPTANCE', 'PENDING', 'HOLDING'].includes(record.status)) {
      throw new BadRequestException('This receiving record has already been handled or cannot be accepted now.');
    }

    const originId = record.originId || record.purchase_orders?.purchase_requests?.originId;
    if (!originId) {
      throw new BadRequestException('The receiving record has no authoritative coffee origin. Final acceptance is blocked.');
    }

    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!warehouse) throw new BadRequestException('Selected warehouse is invalid.');

    const acceptedQuantity = inspection.result === 'PASSED'
      ? record.netWeightKg
      : Number(inspection.acceptedQuantityKg);
    const rejectedQuantity = inspection.result === 'PASSED'
      ? 0
      : Number(inspection.rejectedQuantityKg || 0);

    if (!Number.isFinite(acceptedQuantity) || acceptedQuantity <= 0) {
      throw new BadRequestException('QC approved quantity is missing or invalid.');
    }
    if (acceptedQuantity > record.netWeightKg || acceptedQuantity + rejectedQuantity !== record.netWeightKg) {
      throw new BadRequestException('QC accepted/rejected quantities do not equal the physically received weight.');
    }

    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.receivingRecord.findUnique({
        where: { id },
        include: { inventory_lots: true, quality_inspections: true },
      });
      if (!locked || locked.status === 'ACCEPTED' || locked.inventory_lots) {
        throw new BadRequestException('Duplicate final acceptance detected: inventory for this GRN already exists.');
      }

      await tx.receivingRecord.update({
        where: { id },
        data: {
          status: 'ACCEPTED',
          acceptedWeightKg: acceptedQuantity,
          confirmedAt: new Date(),
          rejectedAt: rejectedQuantity > 0 ? new Date() : null,
        },
      });

      const count = await tx.inventoryLot.count();
      const lot = await tx.inventoryLot.create({
        data: {
          lotNo: `LOT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`,
          originId,
          warehouseId,
          receivingRecordId: id,
          type: 'GREEN',
          grade: inspection.grade,
          totalWeightKg: acceptedQuantity,
          availableWeightKg: acceptedQuantity,
          moisturePercent: record.moisturePercent,
          notes: `QC ${inspection.inspectionNo}: ${inspection.result}; physical weight ${record.netWeightKg} kg; accepted ${acceptedQuantity} kg; rejected ${rejectedQuantity} kg`,
        },
      });

      await tx.inventoryLedger.create({
        data: {
          lotId: lot.id,
          type: 'IN',
          quantity: acceptedQuantity,
          balanceAfter: acceptedQuantity,
          reference: `${record.grnNo} | PO: ${record.purchase_orders?.orderNo || 'N/A'} | QC: ${inspection.inspectionNo}`,
          notes: `Final Storekeeper acceptance of ${acceptedQuantity} kg from ${record.suppliers.name}; rejected portion ${rejectedQuantity} kg`,
        },
      });

      if (record.purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: record.purchaseOrderId },
          include: { receiving_records: { select: { acceptedWeightKg: true, status: true, netWeightKg: true } } },
        });
        if (po) {
          const acceptedTotal = po.receiving_records
            .filter(r => r.status === 'ACCEPTED')
            .reduce((sum, r) => sum + (r.acceptedWeightKg || r.netWeightKg), 0) + acceptedQuantity;
          await tx.purchaseOrder.update({
            where: { id: po.id },
            data: { status: acceptedTotal >= po.quantityKg ? 'FULLY_RECEIVED' : 'PARTIALLY_RECEIVED' },
          });

          // Automatically establish Supplier Obligation (Accounts Payable) for accepted coffee
          const existingPayable = await tx.supplierPayable.findUnique({
            where: { receivingRecordId: id },
          });
          if (!existingPayable && po.agreedPricePerKg > 0) {
            const countPayable = await tx.supplierPayable.count();
            const payableNo = `PAYABLE-${new Date().getFullYear()}-${String(countPayable + 1).padStart(4, '0')}`;
            const totalObligation = Number((acceptedQuantity * po.agreedPricePerKg).toFixed(2));
            const dueDate = new Date(Date.now() + 30 * 86400000); // Standard Net 30 days
            await tx.supplierPayable.create({
              data: {
                payableNo,
                supplierId: record.supplierId,
                purchaseOrderId: po.id,
                receivingRecordId: id,
                acceptedQuantityKg: acceptedQuantity,
                agreedPricePerKg: po.agreedPricePerKg,
                totalAmount: totalObligation,
                paidAmount: 0,
                balance: totalObligation,
                currency: po.currency || 'ETB',
                dueDate,
                status: 'UNPAID',
                notes: `Supplier obligation for GRN ${record.grnNo} (${acceptedQuantity} kg @ ETB ${po.agreedPricePerKg}/kg)`,
              },
            });
          }
        }
      }

      return lot;
    }, { maxWait: 15000, timeout: 30000 });
  }

  async reject(id: string, reason: string) {
    const record = await this.findOne(id);

    // Accept HOLDING, PENDING, QUARANTINED, or AWAITING_ACCEPTANCE statuses
    if (!['HOLDING', 'PENDING', 'QUARANTINED', 'AWAITING_ACCEPTANCE'].includes(record.status)) {
      throw new BadRequestException(`GRN in '${record.status}' status cannot be rejected. Only HOLDING, PENDING, QUARANTINED, or AWAITING_ACCEPTANCE GRNs can be returned.`);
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

      // === PO STATUS UPDATE: Recalculate remaining ===
      if (record.purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: record.purchaseOrderId },
          include: { receiving_records: { select: { netWeightKg: true, status: true, id: true } } },
        });

        if (po) {
          const confirmedQty = po.receiving_records
            .filter(r => r.status === 'CONFIRMED')
            .reduce((sum, r) => sum + r.netWeightKg, 0);
          const pendingCount = po.receiving_records
            .filter(r => r.status === 'PENDING' && r.id !== id) // Exclude this rejected one
            .length;

          // If no confirmed and no other pending, revert to SENT
          if (confirmedQty === 0 && pendingCount === 0) {
            await tx.purchaseOrder.update({
              where: { id: record.purchaseOrderId },
              data: { status: 'SENT' },
            });
          }
        }
      }

      return rejectedRecord;
    }, { maxWait: 15000, timeout: 30000 });
  }

  /**
   * Check QC status for a receiving record
   * Returns comprehensive information about QC readiness
   */
  async checkQcStatus(id: string) {
    const record = await this.findOne(id);

    const hasInspection = !!record.quality_inspections;
    const inspectionResult = record.quality_inspections?.result || 'NOT_STARTED';
    const canConfirm = hasInspection && ['PASSED', 'PARTIAL'].includes(inspectionResult);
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
      return 'Quality inspection passed - ready for Storekeeper final acceptance';
    }
    if (result === 'PARTIAL') {
      return 'Partial acceptance recorded by QC - Storekeeper must confirm accepted and rejected portions';
    }
    if (result === 'REJECTED') {
      return 'Quality inspection failed - shipment quarantined, must be returned to supplier';
    }
    return 'Unknown inspection status';
  }
}
