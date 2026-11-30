"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const receiving_service_1 = require("./receiving.service");
const quality_service_1 = require("../quality/quality.service");
const prisma_service_1 = require("../../prisma/prisma.service");
describe('Flavor ERP — End-to-End Receiving and QC Workflow', () => {
    let receivingService;
    let qualityService;
    let dbReceivingRecord = null;
    let dbQualityInspection = null;
    let dbInventoryLot = null;
    let dbInventoryLedger = null;
    let dbSupplierReturn = null;
    const mockOrigin = {
        id: 'origin-yirg-01',
        name: 'Yirgacheffe Grade 1 Washed',
        region: 'Gedeo, Yirgacheffe',
        code: 'YIRG-01',
    };
    const mockSupplier = {
        id: 'sup-01',
        name: 'Yirgacheffe Coffee Farmers Coop',
        email: 'demo.supplier@flavorcoffee.et',
    };
    const mockPurchaseOrder = {
        id: 'po-01',
        orderNo: 'PO-2026-001',
        status: 'SENT',
        supplierId: 'sup-01',
        totalKg: 5000,
        unitPrice: 8.5,
        totalAmount: 42500,
        purchase_requests: {
            originId: 'origin-yirg-01',
            coffee_origins: mockOrigin,
            requestNo: 'PR-2026-001',
        },
        receiving_records: [],
    };
    const mockWarehouse = {
        id: 'wh-green-01',
        name: 'Main Green Coffee Warehouse',
        code: 'WH-GREEN',
    };
    const mockPrisma = {
        receivingRecord: {
            create: jest.fn((args) => {
                dbReceivingRecord = {
                    id: 'rec-001',
                    grnNo: 'GRN-2026-001',
                    status: 'HOLDING',
                    originId: args.data.originId,
                    supplierId: args.data.supplierId,
                    purchaseOrderId: args.data.purchaseOrderId,
                    truckPlate: args.data.truckPlate,
                    driverName: args.data.driverName,
                    bagsReceived: args.data.bagsReceived,
                    grossWeightKg: args.data.grossWeightKg,
                    tareWeightKg: args.data.tareWeightKg,
                    netWeightKg: args.data.netWeightKg,
                    moisturePercent: args.data.moisturePercent,
                    acceptedWeightKg: null,
                    suppliers: mockSupplier,
                    coffee_origins: mockOrigin,
                    purchase_orders: mockPurchaseOrder,
                    quality_inspections: null,
                    inventory_lots: null,
                };
                return Promise.resolve(dbReceivingRecord);
            }),
            findUnique: jest.fn(() => {
                if (!dbReceivingRecord)
                    return Promise.resolve(null);
                return Promise.resolve({
                    ...dbReceivingRecord,
                    suppliers: mockSupplier,
                    coffee_origins: mockOrigin,
                    purchase_orders: mockPurchaseOrder,
                    quality_inspections: dbQualityInspection,
                    inventory_lots: dbInventoryLot,
                });
            }),
            update: jest.fn((args) => {
                dbReceivingRecord = { ...dbReceivingRecord, ...args.data };
                return Promise.resolve(dbReceivingRecord);
            }),
            count: jest.fn().mockResolvedValue(0),
            findMany: jest.fn(() => Promise.resolve([dbReceivingRecord])),
        },
        qualityInspection: {
            count: jest.fn().mockResolvedValue(0),
            create: jest.fn((args) => {
                dbQualityInspection = {
                    id: 'qc-001',
                    inspectionNo: args.data.inspectionNo,
                    result: 'PENDING',
                    inspectorId: args.data.inspectorId,
                    receivingRecordId: args.data.receivingRecordId,
                    originId: args.data.originId,
                    sampleWeightG: args.data.sampleWeightG,
                    primaryDefects: args.data.primaryDefects,
                    secondaryDefects: args.data.secondaryDefects,
                    moisturePercent: args.data.moisturePercent,
                    colorRating: args.data.colorRating,
                    smellRating: args.data.smellRating,
                    foreignMatter: args.data.foreignMatter,
                    notes: args.data.notes,
                    receiving_records: {
                        ...dbReceivingRecord,
                        suppliers: mockSupplier,
                    },
                    coffee_origins: mockOrigin,
                };
                return Promise.resolve(dbQualityInspection);
            }),
            findUnique: jest.fn(() => {
                if (!dbQualityInspection)
                    return Promise.resolve(null);
                return Promise.resolve({
                    ...dbQualityInspection,
                    receiving_records: {
                        ...dbReceivingRecord,
                        suppliers: mockSupplier,
                    },
                    coffee_origins: mockOrigin,
                });
            }),
            update: jest.fn((args) => {
                dbQualityInspection = { ...dbQualityInspection, ...args.data };
                return Promise.resolve(dbQualityInspection);
            }),
        },
        coffeeOrigin: {
            findUnique: jest.fn().mockResolvedValue(mockOrigin),
        },
        warehouse: {
            findUnique: jest.fn().mockResolvedValue(mockWarehouse),
        },
        inventoryLot: {
            count: jest.fn().mockResolvedValue(5),
            create: jest.fn((args) => {
                dbInventoryLot = { id: 'lot-001', ...args.data };
                return Promise.resolve(dbInventoryLot);
            }),
        },
        inventoryLedger: {
            create: jest.fn((args) => {
                dbInventoryLedger = { id: 'ledger-001', ...args.data };
                return Promise.resolve(dbInventoryLedger);
            }),
        },
        supplierReturn: {
            count: jest.fn().mockResolvedValue(2),
            create: jest.fn((args) => {
                dbSupplierReturn = { id: 'ret-001', ...args.data };
                return Promise.resolve(dbSupplierReturn);
            }),
        },
        notification: {
            create: jest.fn().mockResolvedValue({}),
        },
        user: {
            findMany: jest.fn().mockResolvedValue([{ id: 'u1' }]),
        },
        purchaseOrder: {
            findUnique: jest.fn().mockResolvedValue(mockPurchaseOrder),
            update: jest.fn().mockResolvedValue(mockPurchaseOrder),
        },
        $transaction: jest.fn((callback) => callback(mockPrisma)),
    };
    beforeEach(async () => {
        dbReceivingRecord = null;
        dbQualityInspection = null;
        dbInventoryLot = null;
        dbInventoryLedger = null;
        dbSupplierReturn = null;
        const module = await testing_1.Test.createTestingModule({
            providers: [
                receiving_service_1.ReceivingService,
                quality_service_1.QualityService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrisma,
                },
            ],
        }).compile();
        receivingService = module.get(receiving_service_1.ReceivingService);
        qualityService = module.get(quality_service_1.QualityService);
        jest.spyOn(qualityService, 'notifyRoles').mockResolvedValue(undefined);
        jest.spyOn(qualityService, 'updateSupplierQualityMetrics').mockResolvedValue(undefined);
    });
    it('Scenario 1 — Complete Coffee Receiving, QC, and Storekeeper Acceptance Lifecycle', async () => {
        const grn = await receivingService.create({
            purchaseOrderId: 'po-01',
            supplierId: 'sup-01',
            driverName: 'Alemayehu Tadesse',
            truckNo: 'ET-3-45678',
            numberOfBags: 80,
            grossWeightKg: 5080,
            tare: 80,
            moisturePercent: 11.2,
            notes: 'Arrived in clean condition, placed in Bay 3 holding area',
        });
        expect(grn.status).toBe('HOLDING');
        expect(grn.netWeightKg).toBe(5000);
        expect(grn.originId).toBe('origin-yirg-01');
        expect(dbInventoryLot).toBeNull();
        const qcStatusBefore = await receivingService.checkQcStatus(grn.id);
        expect(qcStatusBefore.canConfirm).toBe(false);
        expect(qcStatusBefore.hasInspection).toBe(false);
        await expect(receivingService.confirm(grn.id, 'wh-green-01')).rejects.toThrow('Quality inspection is mandatory before final receiving acceptance.');
        const inspection = await qualityService.createInspection({
            receivingRecordId: grn.id,
            sampleWeightGrams: 350,
            primaryDefects: 0,
            secondaryDefects: 1,
            moisturePercent: 11.2,
            colorRating: 'BLUISH_GREEN',
            smellRating: 'CLEAN_FRESH',
            foreignMatter: false,
            inspectionDuration: 25,
            notes: 'Exceptional clean cup, zero primary defects, vibrant acidity.',
        }, 'inspector-qc-01');
        expect(inspection.originId).toBe('origin-yirg-01');
        expect(inspection.inspectionNo).toContain('QC-2026-');
        const passedQc = await qualityService.passInspection(inspection.id);
        expect(passedQc.result).toBe('PASSED');
        expect(passedQc.grade).toBe('GRADE_1');
        expect(passedQc.acceptedQuantityKg).toBe(5000);
        expect(dbReceivingRecord.status).toBe('AWAITING_ACCEPTANCE');
        const qcStatusAfterPass = await receivingService.checkQcStatus(grn.id);
        expect(qcStatusAfterPass.hasInspection).toBe(true);
        expect(qcStatusAfterPass.inspectionResult).toBe('PASSED');
        expect(qcStatusAfterPass.canConfirm).toBe(true);
        expect(qcStatusAfterPass.mustReturn).toBe(false);
        const confirmationResult = await receivingService.confirm(grn.id, 'wh-green-01');
        expect(confirmationResult).toBeDefined();
        expect(dbReceivingRecord.status).toBe('ACCEPTED');
        expect(dbInventoryLot).toBeDefined();
        expect(dbInventoryLot.type).toBe('GREEN');
        expect(dbInventoryLot.grade).toBe('GRADE_1');
        expect(dbInventoryLot.originId).toBe('origin-yirg-01');
        expect(dbInventoryLot.totalWeightKg).toBe(5000);
        expect(dbInventoryLot.availableWeightKg).toBe(5000);
        expect(dbInventoryLot.warehouseId).toBe('wh-green-01');
        expect(dbInventoryLedger).toBeDefined();
        expect(dbInventoryLedger.type).toBe('IN');
        expect(dbInventoryLedger.quantity).toBe(5000);
        expect(dbInventoryLedger.lotId).toBe('lot-001');
    });
    it('Scenario 2 — QC Rejection transitions GRN to QUARANTINED and prevents inventory acceptance', async () => {
        const grn = await receivingService.create({
            purchaseOrderId: 'po-01',
            supplierId: 'sup-01',
            driverName: 'Tesfaye Bekele',
            truckNo: 'ET-3-99999',
            numberOfBags: 50,
            grossWeightKg: 3050,
            tare: 50,
            moisturePercent: 14.8,
        });
        expect(grn.status).toBe('HOLDING');
        const inspection = await qualityService.createInspection({
            receivingRecordId: grn.id,
            sampleWeightG: 350,
            primaryDefects: 15,
            secondaryDefects: 25,
            moisturePercent: 14.8,
            colorRating: 'BROWNISH',
            smellRating: 'FERMENTED_MOLDY',
            foreignMatter: true,
        }, 'inspector-qc-01');
        await qualityService.rejectInspection(inspection.id, 'High moisture (14.8%) and mold detected');
        expect(dbReceivingRecord.status).toBe('QUARANTINED');
        const qcCheck = await receivingService.checkQcStatus(grn.id);
        expect(qcCheck.canConfirm).toBe(false);
        expect(qcCheck.mustReturn).toBe(true);
        await expect(receivingService.confirm(grn.id, 'wh-green-01')).rejects.toThrow(common_1.BadRequestException);
        expect(dbInventoryLot).toBeNull();
        const returnResult = await receivingService.reject(grn.id, 'Returned per QC inspection decision: mold');
        expect(returnResult).toBeDefined();
        expect(dbReceivingRecord.status).toBe('REJECTED');
        expect(dbSupplierReturn).toBeDefined();
        expect(dbSupplierReturn.quantityKg).toBe(3000);
        expect(dbSupplierReturn.status).toBe('INITIATED');
    });
    it('Scenario 3 — Partial Acceptance registers only approved quantity into green inventory', async () => {
        const grn = await receivingService.create({
            purchaseOrderId: 'po-01',
            supplierId: 'sup-01',
            driverName: 'Dawit Mengistu',
            truckNo: 'ET-3-11223',
            numberOfBags: 65,
            grossWeightKg: 4065,
            tare: 65,
            moisturePercent: 11.5,
        });
        const inspection = await qualityService.createInspection({
            receivingRecordId: grn.id,
            sampleWeightG: 350,
            primaryDefects: 2,
            secondaryDefects: 8,
            moisturePercent: 11.5,
            colorRating: 'GREEN',
            smellRating: 'CLEAN_FRESH',
            foreignMatter: false,
        }, 'inspector-qc-01');
        await qualityService.partialAcceptInspection(inspection.id, 3000, '1000 kg insect-damaged bags isolated at dock');
        expect(dbReceivingRecord.status).toBe('AWAITING_ACCEPTANCE');
        const qcStatus = await receivingService.checkQcStatus(grn.id);
        expect(qcStatus.canConfirm).toBe(true);
        expect(qcStatus.inspectionResult).toBe('PARTIAL');
        await receivingService.confirm(grn.id, 'wh-green-01');
        expect(dbReceivingRecord.status).toBe('ACCEPTED');
        expect(dbInventoryLot).toBeDefined();
        expect(dbInventoryLot.totalWeightKg).toBe(3000);
        expect(dbInventoryLot.availableWeightKg).toBe(3000);
        expect(dbInventoryLedger.quantity).toBe(3000);
    });
});
//# sourceMappingURL=receiving-qc-workflow.spec.js.map