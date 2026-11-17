import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PackagingService } from './packaging.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PackagingService - Inventory Integration', () => {
  let service: PackagingService;
  let prisma: PrismaService;

  const mockPrismaService = {
    packingJob: {
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
    },
    inventoryLot: {
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
    inventoryLedger: {
      create: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PackagingService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<PackagingService>(PackagingService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('complete() - Finished Goods Creation', () => {
    it('should REJECT completion when job not found', async () => {
      // Arrange
      mockPrismaService.packingJob.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.complete('job1', { warehouseId: 'wh1' })
      ).rejects.toThrow(NotFoundException);
    });

    it('should REJECT completion when already completed', async () => {
      // Arrange
      mockPrismaService.packingJob.findUnique.mockResolvedValue({
        id: 'job1',
        jobNo: 'PKJ-2026-001',
        totalWeightKg: 50,
        status: 'COMPLETED', // ALREADY DONE
        roasting_batches: {
          output_lot: { id: 'lot1', lotNo: 'LOT-001' },
        },
        package_sizes: { name: '250g Bag', weightKg: 0.25 },
      });

      // Act & Assert
      await expect(
        service.complete('job1', { warehouseId: 'wh1' })
      ).rejects.toThrow('already completed');
    });

    it('should REJECT when roasting batch has no output lot', async () => {
      // Arrange: Packing job but roasting not completed
      mockPrismaService.packingJob.findUnique.mockResolvedValue({
        id: 'job1',
        jobNo: 'PKJ-2026-001',
        totalWeightKg: 50,
        status: 'IN_PROGRESS',
        roasting_batches: {
          output_lot: null, // NO OUTPUT LOT YET
        },
        package_sizes: { name: '250g Bag', weightKg: 0.25 },
      });

      // Act & Assert
      await expect(
        service.complete('job1', { warehouseId: 'wh1' })
      ).rejects.toThrow('No output lot found');
    });

    it('should deduct roasted inventory and create finished goods lot', async () => {
      // Arrange: Normal packaging scenario
      const mockJob = {
        id: 'job1',
        jobNo: 'PKJ-2026-001',
        totalWeightKg: 50, // 50kg total (200 bags × 0.25kg)
        quantity: 200,
        status: 'IN_PROGRESS',
        roasting_batches: {
          output_lot: {
            id: 'roasted-lot-1',
            lotNo: 'LOT-2026-0100', // ROASTED lot
            totalWeightKg: 100,       // Physical inventory
            availableWeightKg: 100,    // All available
            reservedWeightKg: 0,       // Not reserved
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            grade: 'PREMIUM',
            coffee_origins: { name: 'Ethiopian' },
          },
        },
        package_sizes: {
          id: 'pkg1',
          name: '250g Bag',
          weightKg: 0.25,
        },
      };

      mockPrismaService.packingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.count.mockResolvedValue(200);

      let roastedLotUpdated = false;
      let finishedGoodsCreated = false;
      let ledgerEntriesCreated = 0;

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            updateMany: jest.fn((params) => {
              // PHASE 3: Verify conditional atomic update parameters
              if (params.where?.id && params.where?.totalWeightKg?.gte && params.where?.availableWeightKg?.gte) {
                roastedLotUpdated = true;
              }
              return Promise.resolve({ count: 1 });  // Success
            }),
            findUnique: jest.fn((params) => {
              if (params.select?.totalWeightKg) {
                // After consuming 50kg: assumed 50kg remaining
                return Promise.resolve({ totalWeightKg: 50 });
              }
              return Promise.resolve({});
            }),
            count: jest.fn().mockResolvedValue(200),
            create: jest.fn((data) => {
              finishedGoodsCreated = true;
              expect(data.data.type).toBe('PACKED');
              expect(data.data.totalWeightKg).toBe(50);
              expect(data.data.roastLevel).toBe('MEDIUM'); // Preserved
              expect(data.data.grade).toBe('PREMIUM'); // Preserved
              return Promise.resolve({
                id: 'finished-lot-1',
                lotNo: 'LOT-2026-0201',
              });
            }),
          },
          inventoryLedger: {
            create: jest.fn(() => {
              ledgerEntriesCreated++;
              return Promise.resolve({});
            }),
          },
          packingJob: {
            updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
            findUnique: jest.fn(() => Promise.resolve({ ...mockJob, status: 'COMPLETED' })),
          },
          user: {
            findMany: jest.fn(() => Promise.resolve([])),
          },
          notification: {
            create: jest.fn(),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      const result = await service.complete('job1', {
        warehouseId: 'wh1',
        notes: 'Premium packaging',
      });

      // Assert
      expect(roastedLotUpdated).toBe(true);
      expect(finishedGoodsCreated).toBe(true);
      expect(ledgerEntriesCreated).toBe(2); // 1 OUT (roasted), 1 IN (finished goods)
      expect(result.finishedGoodsLot.lotNo).toBe('LOT-2026-0201');
      expect(result.finishedGoodsLot.type).toBe('PACKED');
      expect(result.finishedGoodsLot.packageType).toBe('250g Bag');
      expect(result.finishedGoodsLot.units).toBe(200);
    });

    it('should preserve roast level and grade in finished goods', async () => {
      // Arrange
      const mockJob = {
        id: 'job1',
        jobNo: 'PKJ-2026-001',
        totalWeightKg: 25,
        quantity: 50,
        status: 'IN_PROGRESS',
        roasting_batches: {
          output_lot: {
            id: 'roasted-lot-1',
            lotNo: 'LOT-2026-0100',
            totalWeightKg: 100,
            availableWeightKg: 100,
            reservedWeightKg: 0,
            originId: 'origin1',
            roastLevel: 'DARK', // DARK roast
            grade: 'SPECIALTY', // SPECIALTY grade
            coffee_origins: { name: 'Colombian' },
          },
        },
        package_sizes: {
          name: '500g Bag',
          weightKg: 0.5,
        },
      };

      mockPrismaService.packingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.count.mockResolvedValue(100);

      let capturedFinishedGoodsData: any;

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            update: jest.fn(() => Promise.resolve({})),
            updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
            findUnique: jest.fn((params) => {
              if (params.select?.totalWeightKg) {
                return Promise.resolve({ totalWeightKg: 75 });  // Remaining after 25kg consumption
              }
              return Promise.resolve({});
            }),
            count: jest.fn().mockResolvedValue(100),
            create: jest.fn((data) => {
              capturedFinishedGoodsData = data.data;
              return Promise.resolve({
                id: 'finished-lot-1',
                lotNo: 'LOT-2026-0101',
              });
            }),
          },
          inventoryLedger: {
            create: jest.fn(() => Promise.resolve({})),
          },
          packingJob: {
            update: jest.fn(() => Promise.resolve({ ...mockJob })),
            updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
            findUnique: jest.fn(() => Promise.resolve({ ...mockJob, status: 'COMPLETED' })),
          },
          user: {
            findMany: jest.fn(() => Promise.resolve([])),
          },
          notification: {
            create: jest.fn(),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      await service.complete('job1', { warehouseId: 'wh1' });

      // Assert
      expect(capturedFinishedGoodsData.roastLevel).toBe('DARK'); // Preserved
      expect(capturedFinishedGoodsData.grade).toBe('SPECIALTY'); // Preserved
      expect(capturedFinishedGoodsData.type).toBe('PACKED');
      expect(capturedFinishedGoodsData.notes).toContain('PKJ-2026-001');
      expect(capturedFinishedGoodsData.notes).toContain('500g Bag');
    });

    it('should REJECT when insufficient roasted coffee available', async () => {
      // Arrange
      const mockJob = {
        id: 'job1',
        jobNo: 'PKJ-2026-001',
        totalWeightKg: 100, // Need 100kg
        quantity: 200,
        status: 'IN_PROGRESS',
        roasting_batches: {
          output_lot: {
            id: 'roasted-lot-1',
            lotNo: 'LOT-2026-0100',
            totalWeightKg: 150,        // 150kg physical
            availableWeightKg: 50,     // ONLY 50kg available (100kg reserved elsewhere)
            reservedWeightKg: 100,
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            grade: 'PREMIUM',
            coffee_origins: { name: 'Ethiopian' },
          },
        },
        package_sizes: {
          name: '500g Bag',
          weightKg: 0.5,
        },
      };

      mockPrismaService.packingJob.findUnique.mockResolvedValue(mockJob);

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            updateMany: jest.fn(() => Promise.resolve({ count: 0 })), // Atomic update fails
            findUnique: jest.fn((params) => {
              if (params.select?.totalWeightKg || params.select?.lotNo) {
                // Return current lot details for error message
                return Promise.resolve({ 
                  lotNo: 'LOT-2026-0100',
                  totalWeightKg: 150,
                  availableWeightKg: 50 
                });
              }
              return Promise.resolve({});
            }),
            count: jest.fn(),
            create: jest.fn(),
          },
          inventoryLedger: {
            create: jest.fn(() => Promise.resolve({})),
          },
          packingJob: {
            updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
            findUnique: jest.fn(() => Promise.resolve(mockJob)),
          },
          user: {
            findMany: jest.fn(() => Promise.resolve([])),
          },
          notification: {
            create: jest.fn(),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act & Assert - Should fail on insufficient available, not total
      await expect(
        service.complete('job1', { warehouseId: 'wh1' })
      ).rejects.toThrow('Insufficient roasted coffee');

      await expect(
        service.complete('job1', { warehouseId: 'wh1' })
      ).rejects.toThrow('Available: 50');
    });

    it('should track package details in finished goods lot', async () => {
      // Arrange
      const mockJob = {
        id: 'job1',
        jobNo: 'PKJ-2026-001',
        totalWeightKg: 120, // 1kg bags × 120 units
        quantity: 120,
        status: 'IN_PROGRESS',
        roasting_batches: {
          output_lot: {
            id: 'roasted-lot-1',
            lotNo: 'LOT-2026-0100',
            totalWeightKg: 200,
            availableWeightKg: 200,
            reservedWeightKg: 0,
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            grade: 'PREMIUM',
            coffee_origins: { name: 'Ethiopian' },
          },
        },
        package_sizes: {
          id: 'pkg1',
          name: '1kg Bag',
          weightKg: 1.0,
        },
      };

      mockPrismaService.packingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.count.mockResolvedValue(150);

      let ledgerNotes: string[] = [];
      let finishedGoodsNotes = '';

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            update: jest.fn(() => Promise.resolve({})),
            updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
            findUnique: jest.fn((params) => {
              if (params.select?.totalWeightKg) {
                return Promise.resolve({ totalWeightKg: 80 });  // 200 - 120
              }
              return Promise.resolve({});
            }),
            count: jest.fn().mockResolvedValue(150),
            create: jest.fn((data) => {
              finishedGoodsNotes = data.data.notes;
              return Promise.resolve({
                id: 'finished-lot-1',
                lotNo: 'LOT-2026-0151',
              });
            }),
          },
          inventoryLedger: {
            create: jest.fn((data) => {
              ledgerNotes.push(data.data.notes);
              return Promise.resolve({});
            }),
          },
          packingJob: {
            update: jest.fn(() => Promise.resolve({ ...mockJob })),
            updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
            findUnique: jest.fn(() => Promise.resolve({ ...mockJob, status: 'COMPLETED' })),
          },
          user: {
            findMany: jest.fn(() => Promise.resolve([])),
          },
          notification: {
            create: jest.fn(),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      const result = await service.complete('job1', { warehouseId: 'wh1' });

      // Assert
      expect(finishedGoodsNotes).toContain('PKJ-2026-001');
      expect(finishedGoodsNotes).toContain('1kg Bag');
      expect(finishedGoodsNotes).toContain('120 units');
      expect(ledgerNotes.some(note => note.includes('1kg Bag'))).toBe(true);
      expect(ledgerNotes.some(note => note.includes('120 units'))).toBe(true);
      expect(result.finishedGoodsLot.packageType).toBe('1kg Bag');
      expect(result.finishedGoodsLot.units).toBe(120);
    });

    it('[PHASE 2] should consume physical and available inventory correctly', async () => {
      // Arrange: Phase 2 - proper accounting with UNRESERVED roasted inventory
      const mockJob = {
        id: 'job1',
        jobNo: 'PKJ-2026-001',
        totalWeightKg: 80,  // Consuming 80kg
        quantity: 160,
        status: 'IN_PROGRESS',
        roasting_batches: {
          output_lot: {
            id: 'roasted-lot-1',
            lotNo: 'LOT-2026-0100',
            totalWeightKg: 200,       // Physical inventory
            availableWeightKg: 200,   // All available (not reserved)
            reservedWeightKg: 0,      // Not reserved for any operation
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            grade: 'PREMIUM',
            coffee_origins: { name: 'Ethiopian' },
          },
        },
        package_sizes: {
          name: '500g Bag',
          weightKg: 0.5,
        },
      };

      mockPrismaService.packingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.count.mockResolvedValue(200);

      let inventoryUpdateVerified = false;
      let ledgerBalanceVerified = false;

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            updateMany: jest.fn((params) => {
              // PHASE 2 VERIFICATION: Consume physical AND available (not reserved)
              inventoryUpdateVerified = 
                params.data.totalWeightKg?.decrement === 80 &&
                params.data.availableWeightKg?.decrement === 80 &&
                params.data.reservedWeightKg === undefined && // NOT touched
                params.where.totalWeightKg?.gte === 80 &&  // Guard
                params.where.availableWeightKg?.gte === 80;  // Guard
              
              return Promise.resolve({ count: 1 });
            }),
            findUnique: jest.fn((params) => {
              if (params.select?.totalWeightKg) {
                // After consuming 80kg: 200 - 80 = 120kg remaining
                return Promise.resolve({ totalWeightKg: 120 });
              }
              return Promise.resolve({});
            }),
            count: jest.fn().mockResolvedValue(200),
            create: jest.fn(() => 
              Promise.resolve({
                id: 'finished-1',
                lotNo: 'LOT-2026-0201',
              })
            ),
          },
          inventoryLedger: {
            create: jest.fn((params) => {
              if (params.data.type === 'OUT') {
                // PHASE 2 VERIFICATION: Balance is physical (total), not available
                ledgerBalanceVerified = params.data.balanceAfter === 120;
              }
              return Promise.resolve({});
            }),
          },
          packingJob: {
            updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
            findUnique: jest.fn(() => Promise.resolve({ ...mockJob, status: 'COMPLETED' })),
          },
          user: {
            findMany: jest.fn(() => Promise.resolve([])),
          },
          notification: {
            create: jest.fn(),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      const result = await service.complete('job1', {
        warehouseId: 'wh1',
      });

      // Assert Phase 2 Correctness
      expect(inventoryUpdateVerified).toBe(true);
      expect(ledgerBalanceVerified).toBe(true);
      expect(result.success).toBe(true);
      
      // Invariant Check:
      // Before: total=200, available=200, reserved=0 → 200 = 200 + 0 ✓
      // After:  total=120, available=120, reserved=0 → 120 = 120 + 0 ✓
    });
  });
});
