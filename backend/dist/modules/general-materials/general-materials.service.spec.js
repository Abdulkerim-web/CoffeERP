"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const general_materials_service_1 = require("./general-materials.service");
const client_1 = require("@prisma/client");
describe('GeneralMaterialsService', () => {
    let service;
    let mockPrisma;
    beforeEach(() => {
        mockPrisma = {
            generalMaterial: {
                findUnique: jest.fn(),
                update: jest.fn(),
            },
            materialPurchase: {
                findUnique: jest.fn(),
                updateMany: jest.fn(),
                update: jest.fn(),
                create: jest.fn(),
            },
            materialStockMovement: {
                create: jest.fn(),
                count: jest.fn().mockResolvedValue(0),
                findUnique: jest.fn().mockResolvedValue(null),
            },
            bankAccount: {
                updateMany: jest.fn(),
            },
            bankTransaction: {
                create: jest.fn(),
            },
            auditLog: {
                create: jest.fn(),
            },
            user: {
                findMany: jest.fn().mockResolvedValue([]),
            },
            notification: {
                createMany: jest.fn(),
            },
            $transaction: jest.fn(async (cb) => cb(mockPrisma)),
        };
        service = new general_materials_service_1.GeneralMaterialsService(mockPrisma);
    });
    it('blocks self-approval when manager tries to approve their own submitted purchase', async () => {
        mockPrisma.materialPurchase.findUnique.mockResolvedValue({
            id: 'pur-1',
            purchaseNo: 'MPUR-2026-0001',
            status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL,
            submittedById: 'user-1',
            quantity: 100,
            unitCost: 15,
            totalCost: 1500,
            material: { id: 'mat-1', name: '250g Bag', quantityAvailable: 50, averageUnitCost: 10 },
        });
        await expect(service.approvePurchase('pur-1', 'user-1')).rejects.toThrow(common_1.ForbiddenException);
        expect(mockPrisma.generalMaterial.update).not.toHaveBeenCalled();
    });
    it('blocks duplicate approval when purchase is already APPROVED', async () => {
        mockPrisma.materialPurchase.findUnique.mockResolvedValue({
            id: 'pur-1',
            purchaseNo: 'MPUR-2026-0001',
            status: client_1.MaterialPurchaseStatus.APPROVED,
            submittedById: 'accountant-1',
            quantity: 100,
            unitCost: 15,
            totalCost: 1500,
            material: { id: 'mat-1', name: '250g Bag', quantityAvailable: 50, averageUnitCost: 10 },
        });
        await expect(service.approvePurchase('pur-1', 'manager-1')).rejects.toThrow(common_1.BadRequestException);
        expect(mockPrisma.generalMaterial.update).not.toHaveBeenCalled();
    });
    it('never adds inventory when a purchase is rejected', async () => {
        mockPrisma.materialPurchase.findUnique.mockResolvedValue({
            id: 'pur-1',
            purchaseNo: 'MPUR-2026-0001',
            status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL,
            submittedById: 'accountant-1',
            material: { id: 'mat-1', name: '250g Bag' },
        });
        mockPrisma.materialPurchase.update.mockResolvedValue({
            id: 'pur-1',
            status: client_1.MaterialPurchaseStatus.REJECTED,
        });
        const result = await service.rejectOrReturnPurchase('pur-1', 'manager-1', 'REJECTED', 'Missing tax invoice');
        expect(result.status).toBe(client_1.MaterialPurchaseStatus.REJECTED);
        expect(mockPrisma.generalMaterial.update).not.toHaveBeenCalled();
        expect(mockPrisma.materialStockMovement.create).not.toHaveBeenCalled();
    });
    it('increments inventory exactly once and records movement when approved', async () => {
        mockPrisma.materialPurchase.findUnique
            .mockResolvedValueOnce({
            id: 'pur-1',
            purchaseNo: 'MPUR-2026-0001',
            materialId: 'mat-1',
            status: client_1.MaterialPurchaseStatus.PENDING_APPROVAL,
            submittedById: 'accountant-1',
            quantity: 100,
            unitCost: 20,
            totalCost: 2000,
            paymentStatus: 'UNPAID',
            bankAccountId: null,
            invoiceNo: 'INV-100',
            material: { id: 'mat-1', name: '250g Bag', quantityAvailable: 50, averageUnitCost: 10 },
        })
            .mockResolvedValueOnce({ id: 'pur-1', status: client_1.MaterialPurchaseStatus.APPROVED });
        mockPrisma.materialPurchase.updateMany.mockResolvedValue({ count: 1 });
        mockPrisma.generalMaterial.update.mockResolvedValue({
            id: 'mat-1',
            quantityAvailable: 150,
        });
        mockPrisma.materialStockMovement.create.mockResolvedValue({ id: 'mov-1' });
        const res = await service.approvePurchase('pur-1', 'manager-1');
        expect(res?.status).toBe(client_1.MaterialPurchaseStatus.APPROVED);
        expect(mockPrisma.generalMaterial.update).toHaveBeenCalledTimes(1);
        expect(mockPrisma.materialStockMovement.create).toHaveBeenCalledTimes(1);
    });
    it('rejects consumption exceeding available material quantity', async () => {
        mockPrisma.generalMaterial.findUnique.mockResolvedValue({
            id: 'mat-1',
            name: '250g Bag',
            unitOfMeasure: 'pcs',
            quantityAvailable: 10,
            isActive: true,
        });
        await expect(service.consumeMaterial('mat-1', 15, 'storekeeper-1')).rejects.toThrow(common_1.BadRequestException);
        expect(mockPrisma.generalMaterial.update).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=general-materials.service.spec.js.map