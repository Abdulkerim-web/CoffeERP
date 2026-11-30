
import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReceivingDto } from './dto/create-receiving.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ReceivingService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) { }

  async create(dto: CreateReceivingDto, actorId?: string, actorRole?: string) {
    if (!dto.purchaseOrderId) {
      throw new BadRequestException(
        'A purchase order is required. Physical receiving must be recorded against the official PO so supplier and origin stay linked.',
      );
    }

    const netWeightKg = dto.grossWeightKg - (dto.tare ?? 0);
    if (netWeightKg <= 0) {
      throw new BadRequestException('Net weight must be greater than zero. Check gross weight and tare.');
    }

    let overDeliveryWarning: string | null = null;

    const record = await this.prisma.$transaction(
      async (tx) => {
        const po = await tx.purchaseOrder.findUnique({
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

        const count = await tx.receivingRecord.count();
        const year = new Date().getFullYear();
        let nextSeq = count + 1;
        let grnNo = `GRN-${year}-${String(nextSeq).padStart(3, '0')}`;
        while (await tx.receivingRecord.findUnique({ where: { grnNo } })) {
          nextSeq++;
          grnNo = `GRN-${year}-${String(nextSeq).padStart(3, '0')}`;
        }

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

        const created = await tx.receivingRecord.create({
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

        await tx.purchaseOrder.update({
          where: { id: po.id },
          data: { status: 'PARTIALLY_RECEIVED' },
        });

        if (actorId) {
          await tx.auditLog.create({
            data: {
              userId: actorId,
              action: 'CREATE',
              entityType: 'ReceivingRecord',
              entityId: created.id,
              entityNo: created.grnNo,
              newValues: {
                status: 'HOLDING',
                purchaseOrderId: po.id,
                orderNo: po.orderNo,
                supplierId: po.supplierId,
                originId,
                netWeightKg,
                actorRole: actorRole || UserRole.STORE_KEEPER,
              },
              notes: `Physical receiving recorded into Temporary Holding (${created.grnNo})`,
            },
          });
        }

        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 },
    );

    // === STAGE 2: NOTIFY QC OFFICER, MANAGER, AND STOREKEEPER ===
    await this.notifyTemporaryReceiving(record);

    return {
      ...record,
      ...(overDeliveryWarning ? { warning: overDeliveryWarning } : {}),
    };
  }

  /**
   * Stage 2: Notify QC Officers, Managers, and Storekeeper about temporary receiving.
   */
  private async notifyTemporaryReceiving(record: any) {
    if (!this.notificationsService) return;
    const poNo = record.purchase_orders?.orderNo || 'No PO';
    const supplierName = record.suppliers?.name || 'Supplier';
    const originName = record.coffee_origins?.name || 'Green Coffee';
    const qty = record.netWeightKg?.toLocaleString() || '?';
    const entityType = record.purchaseOrderId ? 'PURCHASE_ORDER' : 'receiving_record';
    const entityId = record.purchaseOrderId || record.id;

    await Promise.all([
      this.notificationsService.notifyRolesIdempotent({
        roles: [UserRole.QUALITY_INSPECTOR],
        type: 'QC_UPDATE',
        title: `Coffee Temporarily Received — Awaiting QC Inspection (${poNo})`,
        message: `[Stage 2: Temporary Receiving] ${record.grnNo} (${poNo}): ${qty} kg of ${originName} from ${supplierName} is in temporary holding awaiting QC inspection. NOT yet in permanent inventory.`,
        entityType,
        entityId,
      }),
      this.notificationsService.notifyRolesIdempotent({
        roles: [UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER],
        type: 'QC_UPDATE',
        title: `Temporary Receiving Recorded — Awaiting QC (${poNo})`,
        message: `[Stage 2: Temporary Receiving] Storekeeper recorded ${record.grnNo} (${qty} kg ${originName} from ${supplierName}) against ${poNo}. Awaiting QC inspection — NOT yet accepted into permanent inventory.`,
        entityType,
        entityId,
      }),
      this.notificationsService.notifyRolesIdempotent({
        roles: [UserRole.STORE_KEEPER],
        type: 'GENERAL',
        title: `Temporary Receiving Recorded — ${poNo} (${record.grnNo})`,
        message: `[Stage 2: Temporary Receiving] ${record.grnNo} (${qty} kg ${originName} from ${supplierName}) for ${poNo} has been recorded in temporary holding and submitted for QC. Coffee is NOT yet in permanent inventory.`,
        entityType,
        entityId,
      }),
    ]);
  }

  async findAll(query: PaginationDto) {
    const page = Math.max(1, Number((query as any).page) || 1);
    const limit = Math.max(1, Number((query as any).limit) || 20);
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

  async confirm(
    id: string,
    warehouseId: string,
    actorId?: string,
    actorRole?: string,
    requestedAcceptedWeightKg?: number,
  ) {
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

    const qcApprovedQuantity = inspection.result === 'PASSED'
      ? record.netWeightKg
      : Number(inspection.acceptedQuantityKg);
    const qcRejectedQuantity = inspection.result === 'PASSED'
      ? 0
      : Number(inspection.rejectedQuantityKg || 0);

    if (!Number.isFinite(qcApprovedQuantity) || qcApprovedQuantity <= 0) {
      throw new BadRequestException('QC approved quantity is missing or invalid.');
    }
    if (qcApprovedQuantity > record.netWeightKg || qcApprovedQuantity + qcRejectedQuantity !== record.netWeightKg) {
      throw new BadRequestException('QC accepted/rejected quantities do not equal the physically received weight.');
    }

    const acceptedQuantity =
      requestedAcceptedWeightKg !== undefined && requestedAcceptedWeightKg !== null
        ? Number(requestedAcceptedWeightKg)
        : qcApprovedQuantity;

    if (!Number.isFinite(acceptedQuantity) || acceptedQuantity <= 0) {
      throw new BadRequestException('Accepted quantity must be greater than zero.');
    }
    if (acceptedQuantity > qcApprovedQuantity) {
      throw new BadRequestException(
        `Accepted quantity (${acceptedQuantity} kg) cannot exceed QC approved quantity (${qcApprovedQuantity} kg).`,
      );
    }
    const rejectedQuantity = Number((record.netWeightKg - acceptedQuantity).toFixed(2));

    let createdPayableNo: string | null = null;
    let createdPayableTotal = 0;

    const lot = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.receivingRecord.findUnique({
        where: { id },
        include: { inventory_lots: true, quality_inspections: true },
      });
      if (!locked || locked.status === 'ACCEPTED' || locked.inventory_lots) {
        throw new BadRequestException('Duplicate final acceptance detected: inventory for this GRN already exists.');
      }

      const guardUpdate = await tx.receivingRecord.updateMany({
        where: {
          id,
          status: { in: ['AWAITING_ACCEPTANCE', 'PENDING', 'HOLDING'] },
        },
        data: {
          status: 'ACCEPTED',
          originId,
          acceptedWeightKg: acceptedQuantity,
          confirmedAt: new Date(),
          rejectedAt: rejectedQuantity > 0 ? new Date() : null,
        },
      });
      if (guardUpdate.count === 0) {
        throw new BadRequestException('Duplicate final acceptance detected: this GRN was already accepted.');
      }

      const year = new Date().getFullYear();
      const lotPrefix = `LOT-${year}-`;
      const lastLot = await tx.inventoryLot.findFirst({
        where: { lotNo: { startsWith: lotPrefix } },
        orderBy: { lotNo: 'desc' },
        select: { lotNo: true },
      });
      let nextLotSeq = (lastLot ? parseInt(lastLot.lotNo.replace(lotPrefix, ''), 10) || 0 : 0) + 1;
      let lotNo = `${lotPrefix}${String(nextLotSeq).padStart(4, '0')}`;
      while (await tx.inventoryLot.findUnique({ where: { lotNo } })) {
        nextLotSeq++;
        lotNo = `${lotPrefix}${String(nextLotSeq).padStart(4, '0')}`;
      }

      const agreedPricePerKg = record.purchase_orders?.agreedPricePerKg || null;

      const lot = await tx.inventoryLot.create({
        data: {
          lotNo,
          originId,
          warehouseId,
          receivingRecordId: id,
          type: 'GREEN',
          grade: inspection.grade,
          totalWeightKg: acceptedQuantity,
          availableWeightKg: acceptedQuantity,
          pricePerKg: agreedPricePerKg,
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
            const pYear = new Date().getFullYear();
            const payPrefix = `PAYABLE-${pYear}-`;
            const lastPay = await tx.supplierPayable.findFirst({
              where: { payableNo: { startsWith: payPrefix } },
              orderBy: { payableNo: 'desc' },
              select: { payableNo: true },
            });
            const nextPaySeq = (lastPay ? parseInt(lastPay.payableNo.replace(payPrefix, ''), 10) || 0 : 0) + 1;
            const payableNo = `${payPrefix}${String(nextPaySeq).padStart(4, '0')}`;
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
            createdPayableNo = payableNo;
            createdPayableTotal = totalObligation;
          }
        }
      }

      if (actorId) {
        await tx.auditLog.create({
          data: {
            userId: actorId,
            action: 'APPROVE',
            entityType: 'ReceivingRecord',
            entityId: id,
            entityNo: record.grnNo,
            oldValues: { status: record.status },
            newValues: {
              status: 'ACCEPTED',
              acceptedWeightKg: acceptedQuantity,
              warehouseId,
              lotId: lot.id,
              lotNo: lot.lotNo,
              actorRole: actorRole || UserRole.STORE_KEEPER,
            },
            notes: `Final Storekeeper acceptance (${acceptedQuantity} kg) transferred from Temporary Holding to ${warehouse.name} as ${lot.lotNo}`,
          },
        });
      }

      return lot;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });

    // === STAGE 4: NOTIFY MANAGER, INVENTORY MANAGER, ACCOUNTANT, QC OFFICER, AND STOREKEEPER ===
    if (this.notificationsService) {
      const poNo = record.purchase_orders?.orderNo || 'N/A';
      const supplierName = record.suppliers?.name || 'Supplier';
      const originName = record.purchase_orders?.purchase_requests?.coffee_origins?.name || 'Green Coffee';
      const qty = acceptedQuantity.toLocaleString();
      const entityType = record.purchaseOrderId ? 'PURCHASE_ORDER' : 'receiving_record';
      const entityId = record.purchaseOrderId || record.id;

      await Promise.all([
        this.notificationsService.notifyRolesIdempotent({
          roles: [UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER],
          type: 'APPROVAL',
          title: `Coffee Successfully Added to Permanent Inventory — ${poNo}`,
          message: `[Stage 4: Permanent Inventory] ${poNo} (${record.grnNo}): ${qty} kg of ${originName} from ${supplierName} officially accepted into ${warehouse.name} as ${lot.lotNo}.`,
          entityType,
          entityId,
        }),
        this.notificationsService.notifyRolesIdempotent({
          roles: [UserRole.INVENTORY_MANAGER],
          type: 'APPROVAL',
          title: `New Inventory Recorded — ${lot.lotNo} (${poNo})`,
          message: `[Stage 4: Permanent Inventory] ${qty} kg of ${originName} (${lot.lotNo}) from ${supplierName} (${poNo}) is now available in ${warehouse.name}.`,
          entityType,
          entityId,
        }),
        this.notificationsService.notifyRolesIdempotent({
          roles: [UserRole.ACCOUNTANT],
          type: 'PAYMENT',
          title: `Supplier Payment Processing Required — ${poNo}`,
          message: `[Stage 4 → 5: Ready for Payment] ${poNo} (${record.grnNo}) from ${supplierName} completed QC and permanent receiving (${qty} kg). ${createdPayableNo ? `Payable ${createdPayableNo} (ETB ${createdPayableTotal.toLocaleString()})` : 'Supplier obligation'} is ready for payment processing.`,
          entityType,
          entityId,
        }),
        this.notificationsService.notifyRolesIdempotent({
          roles: [UserRole.QUALITY_INSPECTOR],
          type: 'QC_UPDATE',
          title: `Inspected Coffee Entered Permanent Inventory — ${poNo}`,
          message: `[Stage 4: Permanent Inventory] ${poNo} (${record.grnNo}, ${qty} kg ${originName}) passed QC and has been officially added to permanent inventory (${lot.lotNo}).`,
          entityType,
          entityId,
        }),
        this.notificationsService.notifyRolesIdempotent({
          roles: [UserRole.STORE_KEEPER],
          type: 'APPROVAL',
          title: `Permanent Receiving Completed — ${poNo}`,
          message: `[Stage 4: Permanent Inventory] Permanent receiving completed for ${poNo} (${record.grnNo}). ${qty} kg added to ${warehouse.name} as ${lot.lotNo}.`,
          entityType,
          entityId,
        }),
      ]);
    }

    return lot;
  }

  async reject(id: string, reason: string, actorId?: string, actorRole?: string) {
    const record = await this.findOne(id);

    // Accept HOLDING, PENDING, QUARANTINED, or AWAITING_ACCEPTANCE statuses
    if (!['HOLDING', 'PENDING', 'QUARANTINED', 'AWAITING_ACCEPTANCE'].includes(record.status)) {
      throw new BadRequestException(`GRN in '${record.status}' status cannot be rejected. Only HOLDING, PENDING, QUARANTINED, or AWAITING_ACCEPTANCE GRNs can be returned.`);
    }

    // Check if there's a failed quality inspection
    const hasFailedInspection = record.quality_inspections &&
      record.quality_inspections.result === 'REJECTED';

    let createdPayableNo: string | null = null;
    let createdPayableTotal = 0;

    const lot = await this.prisma.$transaction(async (tx) => {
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
            .filter(r => ['ACCEPTED', 'CONFIRMED'].includes(r.status))
            .reduce((sum, r) => sum + r.netWeightKg, 0);
          const pendingCount = po.receiving_records
            .filter(r => ['HOLDING', 'PENDING', 'AWAITING_ACCEPTANCE'].includes(r.status) && r.id !== id)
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

      if (actorId) {
        await tx.auditLog.create({
          data: {
            userId: actorId,
            action: 'REJECT',
            entityType: 'ReceivingRecord',
            entityId: id,
            entityNo: record.grnNo,
            oldValues: { status: record.status },
            newValues: {
              status: 'REJECTED',
              reason,
              actorRole: actorRole || UserRole.STORE_KEEPER,
            },
            notes: `GRN ${record.grnNo} rejected/returned: ${reason}`,
          },
        });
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
