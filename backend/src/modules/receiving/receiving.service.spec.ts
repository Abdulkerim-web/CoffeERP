import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ReceivingService } from './receiving.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ReceivingService - QC Gate', () => {
  let service: ReceivingService;
  let prisma: PrismaService;

  const mockPrismaService = {
    receivingRecord: {
      count: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    inventoryLot: {
      count: jest.fn(),
      create: jest.fn(),
    },
    inventoryLedger: {
      create: jest.fn(),
    },
    supplierReturn: {
      count: jest.fn(),
      create: jest.fn(),
    },
    warehouse: {
      findUnique: jest.fn().mockResolvedValue({ id: 'warehouse1', name: 'Main Warehouse' }),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReceivingService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ReceivingService>(ReceivingService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('confirm() - QC Gate Enforcement', () => {
    it('should REJECT confirmation when NO quality inspection exists', async () => {
      // Arrange: Receiving record without quality inspection
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        netWeightKg: 6000,
        supplierId: 'sup1',
        quality_inspections: null, // NO INSPECTION
        suppliers: { name: 'Test Supplier' },
      });

      // Act & Assert
      await expect(
        service.confirm('1', 'warehouse1')
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.confirm('1', 'warehouse1')
      ).rejects.toThrow('Quality inspection is mandatory');
    });

    it('should REJECT confirmation when quality inspection is PENDING', async () => {
      // Arrange: Inspection exists but not finalized
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        originId: 'origin1',
        netWeightKg: 6000,
        supplierId: 'sup1',
        quality_inspections: {
          id: 'qc1',
          inspectionNo: 'QC-2026-001',
          result: 'PENDING', // INSPECTION NOT FINALIZED
        },
        suppliers: { name: 'Test Supplier' },
      });

      // Act & Assert
      await expect(
        service.confirm('1', 'warehouse1')
      ).rejects.toThrow('inspection is still pending');
    });

    it('should REJECT confirmation when quality inspection FAILED', async () => {
      // Arrange: Inspection failed
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        originId: 'origin1',
        netWeightKg: 6000,
        supplierId: 'sup1',
        quality_inspections: {
          id: 'qc1',
          inspectionNo: 'QC-2026-001',
          result: 'REJECTED', // FAILED QC
          notes: 'High defect count',
        },
        suppliers: { name: 'Test Supplier' },
      });

      // Act & Assert
      await expect(
        service.confirm('1', 'warehouse1')
      ).rejects.toThrow('Rejected coffee cannot be accepted into usable inventory');
    });

    it('should ALLOW confirmation when quality inspection PASSED', async () => {
      // Arrange: Inspection passed
      const mockReceivingRecord = {
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        originId: 'origin1',
        netWeightKg: 6000,
        moisturePercent: 11.5,
        supplierId: 'sup1',
        quality_inspections: {
          id: 'qc1',
          inspectionNo: 'QC-2026-001',
          result: 'PASSED', // QC PASSED ✓
          grade: 'PREMIUM',
        },
        suppliers: { name: 'Test Supplier' },
      };

      mockPrismaService.receivingRecord.findUnique.mockResolvedValue(mockReceivingRecord);
      mockPrismaService.inventoryLot.count.mockResolvedValue(10);

      const mockTransaction = jest.fn((callback) => {
        return callback({
          receivingRecord: {
            update: jest.fn().mockResolvedValue({}),
            findUnique: jest.fn().mockResolvedValue({ id: '1', status: 'HOLDING', inventory_lots: null }),
          },
          inventoryLot: {
            count: jest.fn().mockResolvedValue(10),
            create: jest.fn().mockResolvedValue({
              id: 'lot1',
              lotNo: 'LOT-2026-0011',
              type: 'GREEN',
              grade: 'PREMIUM',
            }),
          },
          inventoryLedger: { create: jest.fn().mockResolvedValue({}) },
          purchaseOrder: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn() },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      const result = await service.confirm('1', 'warehouse1');

      // Assert
      expect(result).toBeDefined();
      expect(mockTransaction).toHaveBeenCalled();
    });

    it('should preserve QC grade in created inventory lot', async () => {
      // Arrange
      const mockReceivingRecord = {
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        originId: 'origin1',
        netWeightKg: 6000,
        moisturePercent: 11.5,
        supplierId: 'sup1',
        quality_inspections: {
          id: 'qc1',
          inspectionNo: 'QC-2026-001',
          result: 'PASSED',
          grade: 'SPECIALTY', // SPECIALTY GRADE
        },
        suppliers: { name: 'Premium Supplier' },
      };

      mockPrismaService.receivingRecord.findUnique.mockResolvedValue(mockReceivingRecord);
      mockPrismaService.inventoryLot.count.mockResolvedValue(20);

      let capturedLotData: any;
      const mockTransaction = jest.fn((callback) => {
        return callback({
          receivingRecord: {
            update: jest.fn(),
            findUnique: jest.fn().mockResolvedValue({ id: '1', status: 'HOLDING', inventory_lots: null }),
          },
          inventoryLot: {
            count: jest.fn().mockResolvedValue(20),
            create: jest.fn((data) => {
              capturedLotData = data.data;
              return Promise.resolve({ id: 'lot1', ...data.data });
            }),
          },
          inventoryLedger: { create: jest.fn() },
          purchaseOrder: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn() },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      await service.confirm('1', 'warehouse1');

      // Assert
      expect(capturedLotData.grade).toBe('SPECIALTY');
      expect(capturedLotData.type).toBe('GREEN');
      expect(capturedLotData.notes).toContain('QC-2026-001');
      expect(capturedLotData.notes).toContain('PASSED');
    });
  });

  describe('reject() - Automatic Supplier Return', () => {
    it('should create supplier return when rejecting after failed QC', async () => {
      // Arrange
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        netWeightKg: 6000,
        supplierId: 'sup1',
        quality_inspections: {
          id: 'qc1',
          inspectionNo: 'QC-2026-001',
          result: 'REJECTED', // FAILED QC
          notes: 'Excessive defects',
        },
        suppliers: { name: 'Problem Supplier' },
      });

      mockPrismaService.supplierReturn.count.mockResolvedValue(5);

      let supplierReturnCreated = false;
      let capturedReturnData: any;

      const mockTransaction = jest.fn((callback) => {
        return callback({
          receivingRecord: {
            update: jest.fn().mockResolvedValue({ id: '1', status: 'REJECTED' }),
          },
          supplierReturn: {
            count: jest.fn().mockResolvedValue(5),
            create: jest.fn((data) => {
              supplierReturnCreated = true;
              capturedReturnData = data.data;
              return Promise.resolve({ id: 'ret1', ...data.data });
            }),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      await service.reject('1', 'Unacceptable quality - too many defects');

      // Assert
      expect(supplierReturnCreated).toBe(true);
      expect(capturedReturnData.returnNo).toBe('RET-2026-006');
      expect(capturedReturnData.supplierId).toBe('sup1');
      expect(capturedReturnData.qualityInspectionId).toBe('qc1');
      expect(capturedReturnData.quantityKg).toBe(6000);
      expect(capturedReturnData.status).toBe('INITIATED');
      expect(capturedReturnData.reason).toContain('Failed quality inspection');
    });

    it('should NOT create supplier return when rejecting without QC', async () => {
      // Arrange: Rejection without QC inspection (e.g., administrative rejection)
      const mockReceivingRecord = {
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        netWeightKg: 6000,
        supplierId: 'sup1',
        quality_inspections: null, // NO QC
        suppliers: { name: 'Test Supplier' },
      };

      mockPrismaService.receivingRecord.findUnique.mockResolvedValue(mockReceivingRecord);

      let supplierReturnCreated = false;

      const mockTransaction = jest.fn((callback) => {
        return callback({
          receivingRecord: {
            update: jest.fn().mockResolvedValue({ id: '1', status: 'REJECTED' }),
          },
          supplierReturn: {
            count: jest.fn(),
            create: jest.fn(() => {
              supplierReturnCreated = true;
              return Promise.resolve({});
            }),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      await service.reject('1', 'Cancelled by management');

      // Assert
      expect(supplierReturnCreated).toBe(false);
    });
  });

  describe('checkQcStatus()', () => {
    it('should return correct status when NO inspection exists', async () => {
      // Arrange
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        quality_inspections: null,
      });

      // Act
      const result = await service.checkQcStatus('1');

      // Assert
      expect(result.hasInspection).toBe(false);
      expect(result.inspectionResult).toBe('NOT_STARTED');
      expect(result.canConfirm).toBe(false);
      expect(result.mustReturn).toBe(false);
      expect(result.message).toContain('Quality inspection required');
    });

    it('should return correct status when inspection is PENDING', async () => {
      // Arrange
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        quality_inspections: {
          id: 'qc1',
          result: 'PENDING',
        },
      });

      // Act
      const result = await service.checkQcStatus('1');

      // Assert
      expect(result.hasInspection).toBe(true);
      expect(result.inspectionResult).toBe('PENDING');
      expect(result.canConfirm).toBe(false);
      expect(result.message).toContain('in progress');
    });

    it('should return correct status when inspection PASSED', async () => {
      // Arrange
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        quality_inspections: {
          id: 'qc1',
          result: 'PASSED',
        },
      });

      // Act
      const result = await service.checkQcStatus('1');

      // Assert
      expect(result.hasInspection).toBe(true);
      expect(result.inspectionResult).toBe('PASSED');
      expect(result.canConfirm).toBe(true);
      expect(result.mustReturn).toBe(false);
      expect(result.message).toContain('ready for Storekeeper final acceptance');
    });

    it('should return correct status when inspection FAILED', async () => {
      // Arrange
      mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
        id: '1',
        grnNo: 'GRN-2026-001',
        status: 'PENDING',
        quality_inspections: {
          id: 'qc1',
          result: 'REJECTED',
        },
      });

      // Act
      const result = await service.checkQcStatus('1');

      // Assert
      expect(result.hasInspection).toBe(true);
      expect(result.inspectionResult).toBe('REJECTED');
      expect(result.canConfirm).toBe(false);
      expect(result.mustReturn).toBe(true);
      expect(result.message).toContain('must be returned to supplier');
    });
  });
});
