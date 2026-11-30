"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeneralMaterialsService = exports.MATERIAL_UPLOAD_DIR = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const fs = require("fs");
const path = require("path");
exports.MATERIAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'material-invoices');
let GeneralMaterialsService = class GeneralMaterialsService {
    constructor(prisma) {
        this.prisma = prisma;
        if (!fs.existsSync(exports.MATERIAL_UPLOAD_DIR)) {
            fs.mkdirSync(exports.MATERIAL_UPLOAD_DIR, { recursive: true });
        }
    }
    async getMaterialsSummary() {
        const materials = await this.prisma.generalMaterial.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' },
        });
        const totalItems = materials.length;
        const lowStockItems = materials.filter((m) => Number(m.quantityAvailable) <= Number(m.reorderThreshold));
        const totalValuation = Number(materials
            .reduce((s, m) => s + Number(m.quantityAvailable) * Number(m.averageUnitCost), 0)
            .toFixed(2));
        const byCategoryMap = new Map();
        for (const m of materials) {
            const prev = byCategoryMap.get(m.category) || {
                category: m.category,
                itemCount: 0,
                totalValuation: 0,
                lowStockCount: 0,
            };
            prev.itemCount += 1;
            prev.totalValuation = Number((prev.totalValuation + Number(m.quantityAvailable) * Number(m.averageUnitCost)).toFixed(2));
            if (Number(m.quantityAvailable) <= Number(m.reorderThreshold)) {
                prev.lowStockCount += 1;
            }
            byCategoryMap.set(m.category, prev);
        }
        const [pendingApprovals, approvedPurchases] = await Promise.all([
            this.prisma.materialPurchase.count({ where: { status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL } }),
            this.prisma.materialPurchase.count({ where: { status: client_1.MaterialPurchaseStatus.APPROVED } }),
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
    async findAllMaterials(query) {
        const where = {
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
    async createMaterial(dto, userId) {
        if (!dto.name?.trim() || !dto.unitOfMeasure?.trim()) {
            throw new common_1.BadRequestException('Material name and unit of measure are required.');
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
    async createPurchase(dto, submittedById, file) {
        const qty = Number(dto.quantity);
        const unitCost = Number(dto.unitCost);
        if (!Number.isFinite(qty) || qty <= 0) {
            throw new common_1.BadRequestException('Purchase quantity must be greater than zero.');
        }
        if (!Number.isFinite(unitCost) || unitCost <= 0) {
            throw new common_1.BadRequestException('Unit cost must be greater than zero.');
        }
        const material = await this.prisma.generalMaterial.findUnique({ where: { id: dto.materialId } });
        if (!material || !material.isActive) {
            throw new common_1.NotFoundException('Selected material not found.');
        }
        let resolvedSupplierName = dto.supplierName?.trim() || null;
        if (dto.supplierId) {
            const sup = await this.prisma.supplier.findUnique({
                where: { id: dto.supplierId },
                select: { id: true, name: true },
            });
            if (!sup)
                throw new common_1.NotFoundException('Selected supplier not found.');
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
                    status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL,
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
                        status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL,
                    },
                },
            });
            return created;
        });
        const managers = await this.prisma.user.findMany({
            where: { role: { in: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER] }, status: 'ACTIVE' },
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
            }).catch(() => { });
        }
        return purchase;
    }
    async findAllPurchases(query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {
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
        return (0, pagination_dto_1.paginate)(rows.map((p) => ({
            ...p,
            quantity: Number(p.quantity),
            unitCost: Number(p.unitCost),
            totalCost: Number(p.totalCost),
        })), total, page, limit);
    }
    async approvePurchase(id, managerId) {
        return this.prisma.$transaction(async (tx) => {
            const purchase = await tx.materialPurchase.findUnique({
                where: { id },
                include: { material: true },
            });
            if (!purchase)
                throw new common_1.NotFoundException('Material purchase record not found.');
            if (purchase.submittedById === managerId) {
                throw new common_1.ForbiddenException('You cannot approve a material purchase that you submitted.');
            }
            if (purchase.status !== client_1.MaterialPurchaseStatus.PENDING_APPROVAL) {
                throw new common_1.BadRequestException(`Purchase ${purchase.purchaseNo} is already '${purchase.status}' and cannot be approved again.`);
            }
            const guard = await tx.materialPurchase.updateMany({
                where: { id, status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL },
                data: {
                    status: client_1.MaterialPurchaseStatus.APPROVED,
                    approvedById: managerId,
                    approvedAt: new Date(),
                },
            });
            if (guard.count === 0) {
                throw new common_1.BadRequestException('Duplicate approval detected for this material purchase.');
            }
            const qty = Number(purchase.quantity);
            const unitCost = Number(purchase.unitCost);
            const totalCost = Number(purchase.totalCost);
            if (purchase.paymentStatus === 'PAID' && purchase.bankAccountId) {
                const bank = await tx.bankAccount.findUnique({ where: { id: purchase.bankAccountId } });
                if (!bank || !bank.isActive) {
                    throw new common_1.BadRequestException('Selected bank account is invalid or inactive.');
                }
                if (bank.balance < totalCost) {
                    throw new common_1.BadRequestException(`Insufficient funds in ${bank.accountName} (ETB ${bank.balance.toLocaleString()}) for material purchase ETB ${totalCost.toLocaleString()}.`);
                }
                const newBankBal = Number((bank.balance - totalCost).toFixed(2));
                const debitGuard = await tx.bankAccount.updateMany({
                    where: { id: bank.id, balance: { gte: totalCost } },
                    data: { balance: newBankBal },
                });
                if (debitGuard.count === 0) {
                    throw new common_1.BadRequestException('Concurrent bank balance conflict.');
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
            const prevAvail = Number(purchase.material.quantityAvailable);
            const prevRecv = Number(purchase.material.quantityReceived);
            const prevAvg = Number(purchase.material.averageUnitCost);
            const newAvail = Number((prevAvail + qty).toFixed(2));
            const newRecv = Number((prevRecv + qty).toFixed(2));
            const newAvgCost = newAvail > 0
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
                    oldValues: { status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL },
                    newValues: { status: client_1.MaterialPurchaseStatus.APPROVED, quantityAdded: qty, newBalance: newAvail },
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
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async rejectOrReturnPurchase(id, managerId, status, reason) {
        if (!reason?.trim() || reason.trim().length < 3) {
            throw new common_1.BadRequestException('Please provide a reason.');
        }
        const purchase = await this.prisma.materialPurchase.findUnique({ where: { id } });
        if (!purchase)
            throw new common_1.NotFoundException('Material purchase not found.');
        if (purchase.status !== client_1.MaterialPurchaseStatus.PENDING_APPROVAL) {
            throw new common_1.BadRequestException('Only PENDING_APPROVAL purchases can be rejected or returned.');
        }
        const targetStatus = status === 'RETURNED' ? client_1.MaterialPurchaseStatus.RETURNED : client_1.MaterialPurchaseStatus.REJECTED;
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
    async consumeMaterial(materialId, quantity, userId, reference, notes, packingJobId) {
        const qty = Number(quantity);
        if (!Number.isFinite(qty) || qty <= 0) {
            throw new common_1.BadRequestException('Consumption quantity must be greater than zero.');
        }
        return this.prisma.$transaction(async (tx) => {
            const material = await tx.generalMaterial.findUnique({ where: { id: materialId } });
            if (!material || !material.isActive) {
                throw new common_1.NotFoundException('Material not found.');
            }
            const avail = Number(material.quantityAvailable);
            if (qty > avail + 0.001) {
                throw new common_1.BadRequestException(`Insufficient stock for ${material.name}. Available: ${avail} ${material.unitOfMeasure}, Requested: ${qty} ${material.unitOfMeasure}.`);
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
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async getMovements(query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {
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
        return (0, pagination_dto_1.paginate)(rows.map((m) => ({
            ...m,
            quantity: Number(m.quantity),
            balanceAfter: Number(m.balanceAfter),
            unitCost: m.unitCost ? Number(m.unitCost) : null,
        })), total, page, limit);
    }
};
exports.GeneralMaterialsService = GeneralMaterialsService;
exports.GeneralMaterialsService = GeneralMaterialsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], GeneralMaterialsService);
//# sourceMappingURL=general-materials.service.js.map