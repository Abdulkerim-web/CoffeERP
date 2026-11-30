import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MaterialCategory, MaterialPurchaseStatus, Prisma, UserRole } from '@prisma/client';
import { paginate } from '../../common/dto/pagination.dto';
import * as fs from 'fs';
import * as path from 'path';

export const MATERIAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'material-invoices');

@Injectable()
export class GeneralMaterialsService {
  constructor(private readonly prisma: PrismaService) {
    if (!fs.existsSync(MATERIAL_UPLOAD_DIR)) {
      fs.mkdirSync(MATERIAL_UPLOAD_DIR, { recursive: true });
    }
  }

  async getMaterialsSummary() {
    const materials = await this.prisma.generalMaterial.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

    const totalItems = materials.length;
    const lowStockItems = materials.filter(
      (m) => Number(m.quantityAvailable) <= Number(m.reorderThreshold),
    );
    const totalValuation = Number(
      materials
        .reduce((s, m) => s + Number(m.quantityAvailable) * Number(m.averageUnitCost), 0)
        .toFixed(2),
    );

    const byCategoryMap = new Map<
      string,
      { category: string; itemCount: number; totalValuation: number; lowStockCount: number }
    >();
    for (const m of materials) {
      const prev = byCategoryMap.get(m.category) || {
        category: m.category,
        itemCount: 0,
        totalValuation: 0,
        lowStockCount: 0,
      };
      prev.itemCount += 1;
      prev.totalValuation = Number(
        (prev.totalValuation + Number(m.quantityAvailable) * Number(m.averageUnitCost)).toFixed(2),
      );
      if (Number(m.quantityAvailable) <= Number(m.reorderThreshold)) {
        prev.lowStockCount += 1;
      }
      byCategoryMap.set(m.category, prev);
    }

    const [pendingApprovals, approvedPurchases] = await Promise.all([
      this.prisma.materialPurchase.count({ where: { status: MaterialPurchaseStatus.PENDING_APPROVAL } }),
      this.prisma.materialPurchase.count({ where: { status: MaterialPurchaseStatus.APPROVED } }),
    ]);

    return {
      totalItems,
      lowStockCount: lowStockItems.length,
      totalValuation,
      pendingApprovals,
      approvedPurchases,
      byCategory: Array.from(byCategoryMap.values()),
    };
  }

  async findAllMaterials(query: { category?: MaterialCategory; search?: string; lowStockOnly?: string }) {
    const where: Prisma.GeneralMaterialWhereInput = {
      isActive: true,
      ...(query.category && { category: query.category }),
      ...(query.search?.trim() && {
        OR: [
          { name: { contains: query.search.trim(), mode: 'insensitive' } },
          { sku: { contains: query.search.trim(), mode: 'insensitive' } },
        ],
      }),
    };

    const rows = await this.prisma.generalMaterial.findMany({
      where,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: {
        packing_material: { select: { id: true, name: true } },
      },
    });

    const mapped = rows.map((m) => {
      const qtyAvail = Number(m.quantityAvailable);
      const qtyRecv = Number(m.quantityReceived);
      const qtyCons = Number(m.quantityConsumed);
      const reorder = Number(m.reorderThreshold);
      const avgCost = Number(m.averageUnitCost);
      return {
        ...m,
        quantityReceived: qtyRecv,
        quantityAvailable: qtyAvail,
        quantityConsumed: qtyCons,
        reorderThreshold: reorder,
        averageUnitCost: avgCost,
        inventoryValue: Number((qtyAvail * avgCost).toFixed(2)),
        isLowStock: qtyAvail <= reorder,
      };
    });

    if (query.lowStockOnly === 'true') {
      return mapped.filter((m) => m.isLowStock);
    }
    return mapped;
  }

  async createMaterial(
    dto: {
      name: string;
      category: MaterialCategory;
      unitOfMeasure: string;
      reorderThreshold?: number;
      storageLocation?: string;
      packingMaterialId?: string;
    },
    userId: string,
  ) {
    if (!dto.name?.trim() || !dto.unitOfMeasure?.trim()) {
      throw new BadRequestException('Material name and unit of measure are required.');
    }

    return this.prisma.$transaction(async (tx) => {
      const count = await tx.generalMaterial.count();
      let seq = count + 1;
      let sku = `MAT-${String(seq).padStart(3, '0')}`;
      while (await tx.generalMaterial.findUnique({ where: { sku } })) {
        seq++;
        sku = `MAT-${String(seq).padStart(3, '0')}`;
      }

      const created = await tx.generalMaterial.create({
        data: {
          sku,
          name: dto.name.trim(),
          category: dto.category,
          unitOfMeasure: dto.unitOfMeasure.trim(),
          reorderThreshold: Number(dto.reorderThreshold || 0).toFixed(2),
          storageLocation: dto.storageLocation?.trim() || null,
          packingMaterialId: dto.packingMaterialId || null,
        },
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: 'CREATE',
          entityType: 'GeneralMaterial',
          entityId: created.id,
          entityNo: sku,
          newValues: { sku, name: created.name, category: created.category, unitOfMeasure: created.unitOfMeasure },
        },
      });

      return created;
    });
  }

  async createPurchase(
    dto: {
      materialId: string;
      supplierId?: string;
      supplierName?: string;
      quantity: number;
      unitCost: number;
      purchaseDate?: string;
      invoiceNo?: string;
      paymentStatus?: string;
      paymentMethod?: string;
      bankAccountId?: string;
      notes?: string;
    },
    submittedById: string,
    file?: Express.Multer.File,
  ) {
    const qty = Number(dto.quantity);
    const unitCost = Number(dto.unitCost);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new BadRequestException('Purchase quantity must be greater than zero.');
    }
    if (!Number.isFinite(unitCost) || unitCost <= 0) {
      throw new BadRequestException('Unit cost must be greater than zero.');
    }

    const material = await this.prisma.generalMaterial.findUnique({ where: { id: dto.materialId } });
    if (!material || !material.isActive) {
      throw new NotFoundException('Selected material not found.');
    }

    let resolvedSupplierName = dto.supplierName?.trim() || null;
    if (dto.supplierId) {
      const sup = await this.prisma.supplier.findUnique({
        where: { id: dto.supplierId },
        select: { id: true, name: true },
      });
      if (!sup) throw new NotFoundException('Selected supplier not found.');
      resolvedSupplierName = sup.name;
    }

    const totalCost = Number((qty * unitCost).toFixed(2));

    const purchase = await this.prisma.$transaction(async (tx) => {
      const count = await tx.materialPurchase.count();
      const year = new Date().getFullYear();
      let seq = count + 1;
      let purchaseNo = `MPUR-${year}-${String(seq).padStart(4, '0')}`;
      while (await tx.materialPurchase.findUnique({ where: { purchaseNo } })) {
        seq++;
        purchaseNo = `MPUR-${year}-${String(seq).padStart(4, '0')}`;
      }

      const created = await tx.materialPurchase.create({
        data: {
          purchaseNo,
          materialId: material.id,
          supplierId: dto.supplierId || null,
          supplierName: resolvedSupplierName,
          quantity: qty.toFixed(2),
          unitOfMeasure: material.unitOfMeasure,
          unitCost: unitCost.toFixed(2),
          totalCost: totalCost.toFixed(2),
          purchaseDate: dto.purchaseDate ? new Date(dto.purchaseDate) : new Date(),
          invoiceNo: dto.invoiceNo?.trim() || null,
          paymentStatus: dto.paymentStatus || 'UNPAID',
          paymentMethod: dto.paymentMethod || null,
          bankAccountId: dto.bankAccountId || null,
          documentPath: file ? file.filename : null,
          documentName: file ? file.originalname : null,
          notes: dto.notes?.trim() || null,
          status: MaterialPurchaseStatus.PENDING_APPROVAL,
          submittedById,
        },
        include: {
          material: { select: { id: true, sku: true, name: true, category: true, unitOfMeasure: true } },
          supplier: { select: { id: true, name: true, supplierId: true } },
          submitted_by: { select: { id: true, name: true, email: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: submittedById,
          action: 'CREATE',
          entityType: 'MaterialPurchase',
          entityId: created.id,
          entityNo: purchaseNo,
          newValues: {
            materialId: material.id,
            materialName: material.name,
            quantity: qty,
            unitOfMeasure: material.unitOfMeasure,
            unitCost,
            totalCost,
            status: MaterialPurchaseStatus.PENDING_APPROVAL,
          },
        },
      });

      return created;
    });

    // Notify Managers for approval
    const managers = await this.prisma.user.findMany({
      where: { role: { in: [UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER] }, status: 'ACTIVE' },
      select: { id: true },
    });
    if (managers.length > 0) {
      await this.prisma.notification.createMany({
        data: managers.map((m) => ({
          userId: m.id,
          type: 'APPROVAL',
          title: `Material Purchase Approval Required — ${purchase.purchaseNo}`,
          message: `${purchase.submitted_by?.name || 'Accountant'} submitted ${purchase.purchaseNo}: ${qty} ${material.unitOfMeasure} of ${material.name} (ETB ${totalCost.toLocaleString()}).`,
          entityType: 'MaterialPurchase',
          entityId: purchase.id,
        })),
      }).catch(() => {});
    }

    return purchase;
  }

  async findAllPurchases(query: { page?: number; limit?: number; status?: MaterialPurchaseStatus; search?: string }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.MaterialPurchaseWhereInput = {
      ...(query.status && { status: query.status }),
      ...(query.search?.trim() && {
        OR: [
          { purchaseNo: { contains: query.search.trim(), mode: 'insensitive' } },
          { invoiceNo: { contains: query.search.trim(), mode: 'insensitive' } },
          { supplierName: { contains: query.search.trim(), mode: 'insensitive' } },
          { material: { name: { contains: query.search.trim(), mode: 'insensitive' } } },
        ],
      }),
    };

    const [rows, total] = await Promise.all([
      this.prisma.materialPurchase.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          material: { select: { id: true, sku: true, name: true, category: true, unitOfMeasure: true } },
          supplier: { select: { id: true, name: true, supplierId: true } },
          bank_account: { select: { id: true, accountName: true, bankName: true } },
          submitted_by: { select: { id: true, name: true, role: true } },
          approved_by: { select: { id: true, name: true, role: true } },
        },
      }),
      this.prisma.materialPurchase.count({ where }),
    ]);

    return paginate(
      rows.map((p) => ({
        ...p,
        quantity: Number(p.quantity),
        unitCost: Number(p.unitCost),
        totalCost: Number(p.totalCost),
      })),
      total,
      page,
      limit,
    );
  }

  /**
   * Manager Approval: Atomically approves purchase, adds stock to GeneralMaterial,
   * records MaterialStockMovement (IN), and optionally debits bankAccountId if PAID.
   */
  async approvePurchase(id: string, managerId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const purchase = await tx.materialPurchase.findUnique({
          where: { id },
          include: { material: true },
        });
        if (!purchase) throw new NotFoundException('Material purchase record not found.');
        if (purchase.submittedById === managerId) {
          throw new ForbiddenException('You cannot approve a material purchase that you submitted.');
        }
        if (purchase.status !== MaterialPurchaseStatus.PENDING_APPROVAL) {
          throw new BadRequestException(
            `Purchase ${purchase.purchaseNo} is already '${purchase.status}' and cannot be approved again.`,
          );
        }

        const guard = await tx.materialPurchase.updateMany({
          where: { id, status: MaterialPurchaseStatus.PENDING_APPROVAL },
          data: {
            status: MaterialPurchaseStatus.APPROVED,
            approvedById: managerId,
            approvedAt: new Date(),
          },
        });
        if (guard.count === 0) {
          throw new BadRequestException('Duplicate approval detected for this material purchase.');
        }

        const qty = Number(purchase.quantity);
        const unitCost = Number(purchase.unitCost);
        const totalCost = Number(purchase.totalCost);

        // Debit bank account if purchase was marked PAID with a bank account
        if (purchase.paymentStatus === 'PAID' && purchase.bankAccountId) {
          const bank = await tx.bankAccount.findUnique({ where: { id: purchase.bankAccountId } });
          if (!bank || !bank.isActive) {
            throw new BadRequestException('Selected bank account is invalid or inactive.');
          }
          if (bank.balance < totalCost) {
            throw new BadRequestException(
              `Insufficient funds in ${bank.accountName} (ETB ${bank.balance.toLocaleString()}) for material purchase ETB ${totalCost.toLocaleString()}.`,
            );
          }
          const newBankBal = Number((bank.balance - totalCost).toFixed(2));
          const debitGuard = await tx.bankAccount.updateMany({
            where: { id: bank.id, balance: { gte: totalCost } },
            data: { balance: newBankBal },
          });
          if (debitGuard.count === 0) {
            throw new BadRequestException('Concurrent bank balance conflict.');
          }

          const txCount = await tx.bankTransaction.count();
          let seq = txCount + 1;
          const year = new Date().getFullYear();
          let transactionNo = `BTX-${year}-${String(seq).padStart(4, '0')}`;
          while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
            seq++;
            transactionNo = `BTX-${year}-${String(seq).padStart(4, '0')}`;
          }
          await tx.bankTransaction.create({
            data: {
              transactionNo,
              bankAccountId: bank.id,
              type: 'WITHDRAWAL',
              amount: totalCost,
              balanceAfter: newBankBal,
              description: `General Material Purchase: ${purchase.material.name} (${purchase.purchaseNo})`,
              reference: purchase.invoiceNo || purchase.purchaseNo,
              transactionDate: purchase.purchaseDate,
              recordedById: managerId,
            },
          });
        }

        // Update GeneralMaterial inventory
        const prevAvail = Number(purchase.material.quantityAvailable);
        const prevRecv = Number(purchase.material.quantityReceived);
        const prevAvg = Number(purchase.material.averageUnitCost);
        const newAvail = Number((prevAvail + qty).toFixed(2));
        const newRecv = Number((prevRecv + qty).toFixed(2));
        const newAvgCost =
          newAvail > 0
            ? Number((((prevAvail * prevAvg) + (qty * unitCost)) / newAvail).toFixed(2))
            : unitCost;

        await tx.generalMaterial.update({
          where: { id: purchase.materialId },
          data: {
            quantityReceived: newRecv.toFixed(2),
            quantityAvailable: newAvail.toFixed(2),
            averageUnitCost: newAvgCost.toFixed(2),
          },
        });

        // Also sync linked PackingMaterial if configured
        if (purchase.material.packingMaterialId) {
          await tx.packingMaterial.update({
            where: { id: purchase.material.packingMaterialId },
            data: {
              stockQty: { increment: qty },
              unitCost,
            },
          });
        }

        const movCount = await tx.materialStockMovement.count();
        let movSeq = movCount + 1;
        const year = new Date().getFullYear();
        let movementNo = `MMOV-${year}-${String(movSeq).padStart(4, '0')}`;
        while (await tx.materialStockMovement.findUnique({ where: { movementNo } })) {
          movSeq++;
          movementNo = `MMOV-${year}-${String(movSeq).padStart(4, '0')}`;
        }

        await tx.materialStockMovement.create({
          data: {
            movementNo,
            materialId: purchase.materialId,
            type: 'IN',
            quantity: qty.toFixed(2),
            balanceAfter: newAvail.toFixed(2),
            unitCost: unitCost.toFixed(2),
            reference: purchase.purchaseNo,
            notes: `Approved purchase from ${purchase.supplierName || 'Supplier'}`,
            recordedById: managerId,
          },
        });

        await tx.auditLog.create({
          data: {
            userId: managerId,
            action: 'APPROVE',
            entityType: 'MaterialPurchase',
            entityId: id,
            entityNo: purchase.purchaseNo,
            oldValues: { status: MaterialPurchaseStatus.PENDING_APPROVAL },
            newValues: { status: MaterialPurchaseStatus.APPROVED, quantityAdded: qty, newBalance: newAvail },
          },
        });

        return tx.materialPurchase.findUnique({
          where: { id },
          include: {
            material: true,
            submitted_by: { select: { id: true, name: true } },
            approved_by: { select: { id: true, name: true } },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 },
    );
  }

  async rejectOrReturnPurchase(
    id: string,
    managerId: string,
    status: 'REJECTED' | 'RETURNED',
    reason: string,
  ) {
    if (!reason?.trim() || reason.trim().length < 3) {
      throw new BadRequestException('Please provide a reason.');
    }
    const purchase = await this.prisma.materialPurchase.findUnique({ where: { id } });
    if (!purchase) throw new NotFoundException('Material purchase not found.');
    if (purchase.status !== MaterialPurchaseStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Only PENDING_APPROVAL purchases can be rejected or returned.');
    }

    const targetStatus =
      status === 'RETURNED' ? MaterialPurchaseStatus.RETURNED : MaterialPurchaseStatus.REJECTED;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.materialPurchase.update({
        where: { id },
        data: {
          status: targetStatus,
          approvedById: managerId,
          approvedAt: new Date(),
          rejectionReason: reason.trim(),
        },
      });
      await tx.auditLog.create({
        data: {
          userId: managerId,
          action: 'REJECT',
          entityType: 'MaterialPurchase',
          entityId: id,
          entityNo: purchase.purchaseNo,
          oldValues: { status: purchase.status },
          newValues: { status: targetStatus, reason: reason.trim() },
        },
      });
      return updated;
    });
  }

  async consumeMaterial(
    materialId: string,
    quantity: number,
    userId: string,
    reference?: string,
    notes?: string,
    packingJobId?: string,
  ) {
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new BadRequestException('Consumption quantity must be greater than zero.');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const material = await tx.generalMaterial.findUnique({ where: { id: materialId } });
        if (!material || !material.isActive) {
          throw new NotFoundException('Material not found.');
        }
        const avail = Number(material.quantityAvailable);
        if (qty > avail + 0.001) {
          throw new BadRequestException(
            `Insufficient stock for ${material.name}. Available: ${avail} ${material.unitOfMeasure}, Requested: ${qty} ${material.unitOfMeasure}.`,
          );
        }

        const newAvail = Math.max(0, Number((avail - qty).toFixed(2)));
        const newConsumed = Number((Number(material.quantityConsumed) + qty).toFixed(2));

        await tx.generalMaterial.update({
          where: { id: materialId },
          data: {
            quantityAvailable: newAvail.toFixed(2),
            quantityConsumed: newConsumed.toFixed(2),
          },
        });

        const movCount = await tx.materialStockMovement.count();
        let movSeq = movCount + 1;
        const year = new Date().getFullYear();
        let movementNo = `MMOV-${year}-${String(movSeq).padStart(4, '0')}`;
        while (await tx.materialStockMovement.findUnique({ where: { movementNo } })) {
          movSeq++;
          movementNo = `MMOV-${year}-${String(movSeq).padStart(4, '0')}`;
        }

        const movement = await tx.materialStockMovement.create({
          data: {
            movementNo,
            materialId,
            type: 'CONSUMPTION',
            quantity: qty.toFixed(2),
            balanceAfter: newAvail.toFixed(2),
            unitCost: material.averageUnitCost,
            reference: reference || null,
            packingJobId: packingJobId || null,
            notes: notes?.trim() || null,
            recordedById: userId,
          },
        });

        await tx.auditLog.create({
          data: {
            userId,
            action: 'UPDATE',
            entityType: 'GeneralMaterialConsumption',
            entityId: materialId,
            entityNo: material.sku,
            newValues: { consumed: qty, balanceAfter: newAvail, reference: reference || null },
          },
        });

        return movement;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 },
    );
  }

  async getMovements(query: { page?: number; limit?: number; materialId?: string }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.MaterialStockMovementWhereInput = {
      ...(query.materialId && { materialId: query.materialId }),
    };

    const [rows, total] = await Promise.all([
      this.prisma.materialStockMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          material: { select: { id: true, sku: true, name: true, category: true, unitOfMeasure: true } },
          recorded_by: { select: { id: true, name: true } },
        },
      }),
      this.prisma.materialStockMovement.count({ where }),
    ]);

    return paginate(
      rows.map((m) => ({
        ...m,
        quantity: Number(m.quantity),
        balanceAfter: Number(m.balanceAfter),
        unitCost: m.unitCost ? Number(m.unitCost) : null,
      })),
      total,
      page,
      limit,
    );
  }
}
