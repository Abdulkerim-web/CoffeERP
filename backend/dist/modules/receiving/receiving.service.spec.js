"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const receiving_service_1 = require("./receiving.service");
describe('ReceivingService (Strict Workflow & Final Acceptance)', () => {
    it('blocks receiving against an unapproved or cancelled PO', async () => {
        const mockTx = {
            purchaseOrder: {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'po-1',
                    orderNo: 'PO-2026-001',
                    supplierId: 'sup-1',
                    status: 'CANCELLED',
                    purchase_requests: { originId: 'orig-1', requestNo: 'PR-001' },
                    receiving_records: [],
                }),
            },
        };
        const mockPrisma = {
            $transaction: jest.fn((cb) => cb(mockTx)),
        };
        const service = new receiving_service_1.ReceivingService(mockPrisma);
        await expect(service.create({
            purchaseOrderId: 'po-1',
            supplierId: 'sup-1',
            numberOfBags: 10,
            grossWeightKg: 600,
            tare: 10,
        }, 'storekeeper-1', 'STORE_KEEPER')).rejects.toThrow(common_1.BadRequestException);
    });
    it('blocks final acceptance if QC has not been completed', async () => {
        const mockPrisma = {
            receivingRecord: {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'grn-1',
                    grnNo: 'GRN-2026-001',
                    status: 'HOLDING',
                    netWeightKg: 590,
                    quality_inspections: { id: 'qc-1', result: 'PENDING' },
                }),
            },
        };
        const service = new receiving_service_1.ReceivingService(mockPrisma);
        await expect(service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER')).rejects.toThrow(common_1.BadRequestException);
    });
    it('blocks final acceptance if QC rejected the shipment', async () => {
        const mockPrisma = {
            receivingRecord: {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'grn-1',
                    grnNo: 'GRN-2026-001',
                    status: 'QUARANTINED',
                    netWeightKg: 590,
                    quality_inspections: { id: 'qc-1', result: 'REJECTED' },
                }),
            },
        };
        const service = new receiving_service_1.ReceivingService(mockPrisma);
        await expect(service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER')).rejects.toThrow(common_1.BadRequestException);
    });
    it('blocks final acceptance when requested quantity exceeds QC-approved quantity', async () => {
        const mockPrisma = {
            receivingRecord: {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'grn-1',
                    grnNo: 'GRN-2026-001',
                    status: 'AWAITING_ACCEPTANCE',
                    originId: 'orig-1',
                    netWeightKg: 590,
                    quality_inspections: { id: 'qc-1', result: 'PARTIAL', acceptedQuantityKg: 400, rejectedQuantityKg: 190 },
                }),
            },
            warehouse: {
                findUnique: jest.fn().mockResolvedValue({ id: 'wh-1', name: 'Main Green Warehouse' }),
            },
        };
        const service = new receiving_service_1.ReceivingService(mockPrisma);
        await expect(service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER', 500)).rejects.toThrow(common_1.BadRequestException);
    });
    it('blocks duplicate final acceptance when lot already exists', async () => {
        const mockTx = {
            receivingRecord: {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'grn-1',
                    status: 'ACCEPTED',
                    inventory_lots: { id: 'lot-1' },
                }),
            },
        };
        const mockPrisma = {
            receivingRecord: {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'grn-1',
                    grnNo: 'GRN-2026-001',
                    status: 'AWAITING_ACCEPTANCE',
                    originId: 'orig-1',
                    netWeightKg: 590,
                    quality_inspections: { id: 'qc-1', result: 'PASSED' },
                }),
            },
            warehouse: {
                findUnique: jest.fn().mockResolvedValue({ id: 'wh-1', name: 'Main Green Warehouse' }),
            },
            $transaction: jest.fn((cb) => cb(mockTx)),
        };
        const service = new receiving_service_1.ReceivingService(mockPrisma);
        await expect(service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER')).rejects.toThrow(common_1.BadRequestException);
    });
});
//# sourceMappingURL=receiving.service.spec.js.map