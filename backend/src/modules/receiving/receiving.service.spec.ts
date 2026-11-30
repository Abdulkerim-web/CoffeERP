import { BadRequestException } from '@nestjs/common';
import { ReceivingService } from './receiving.service';

describe('ReceivingService (Strict Workflow & Final Acceptance)', () => {
  it('blocks receiving against an unapproved or cancelled PO', async () => {
    const mockTx: any = {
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
    const mockPrisma: any = {
      $transaction: jest.fn((cb) => cb(mockTx)),
    };
    const service = new ReceivingService(mockPrisma);
    await expect(
      service.create(
        {
          purchaseOrderId: 'po-1',
          supplierId: 'sup-1',
          numberOfBags: 10,
          grossWeightKg: 600,
          tare: 10,
        } as any,
        'storekeeper-1',
        'STORE_KEEPER',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks final acceptance if QC has not been completed', async () => {
    const mockPrisma: any = {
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
    const service = new ReceivingService(mockPrisma);
    await expect(
      service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER'),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks final acceptance if QC rejected the shipment', async () => {
    const mockPrisma: any = {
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
    const service = new ReceivingService(mockPrisma);
    await expect(
      service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER'),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks final acceptance when requested quantity exceeds QC-approved quantity', async () => {
    const mockPrisma: any = {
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
    const service = new ReceivingService(mockPrisma);
    await expect(
      service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER', 500),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks duplicate final acceptance when lot already exists', async () => {
    const mockTx: any = {
      receivingRecord: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'grn-1',
          status: 'ACCEPTED',
          inventory_lots: { id: 'lot-1' },
        }),
      },
    };
    const mockPrisma: any = {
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
    const service = new ReceivingService(mockPrisma);
    await expect(
      service.confirm('grn-1', 'wh-1', 'storekeeper-1', 'STORE_KEEPER'),
    ).rejects.toThrow(BadRequestException);
  });
});
