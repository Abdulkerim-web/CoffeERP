import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RoastingService } from './roasting.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('RoastingService - Production Loop', () => {
  let service: RoastingService;
  let prisma: PrismaService;

  const mockPrismaService = {
    roastingBatch: {
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    roastingJob: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    roastingJobLot: {
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
    inventoryLot: {
      count: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    inventoryLedger: {
      create: jest.fn(),
    },
    roastYieldStandard: {
      findUnique: jest.fn(),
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
        RoastingService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<RoastingService>(RoastingService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('completeBatch() - Inventory Integration', () => {
    it('should REJECT completion when no lots are assigned to job', async () => {
      // Arrange: Batch with no assigned lots
      mockPrismaService.roastingBatch.findUnique.mockResolvedValue({
        id: 'batch1',
        batchNo: 'RB-2026-001',
        greenInputKg: 100,
        roastLevel: 'MEDIUM',
        status: 'IN_PROGRESS',
        roasting_jobs: {
          id: 'job1',
          originId: 'origin1',
          roasting_job_lots: [], // NO LOTS ASSIGNED
          coffee_origins: { name: 'Ethiopian Yirgacheffe' },
        },
      });

      mockPrismaService.$transaction.mockImplementation((callback) => {
        return callback(mockPrismaService);
      });

      // Act & Assert
      await expect(
        service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' })
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' })
      ).rejects.toThrow('No inventory lots assigned');
    });

    it('should REJECT completion when already completed', async () => {
      // Arrange: Already completed batch
      mockPrismaService.roastingBatch.findUnique.mockResolvedValue({
        id: 'batch1',
        batchNo: 'RB-2026-001',
        greenInputKg: 100,
        roastLevel: 'MEDIUM',
        status: 'COMPLETED', // ALREADY DONE
        roasting_jobs: {
          roasting_job_lots: [{ inventoryLotId: 'lot1', quantityKg: 100 }],
        },
      });

      // Act & Assert
      await expect(
        service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' })
      ).rejects.toThrow('Batch already completed');
    });

    it('should deduct inventory using FIFO and create roasted lot', async () => {
      // Arrange: Normal roasting scenario
      const mockBatch = {
        id: 'batch1',
        batchNo: 'RB-2026-001',
        greenInputKg: 100,
        roastLevel: 'MEDIUM',
        roastingJobId: 'job1',
        status: 'IN_PROGRESS',
        roasting_jobs: {
          id: 'job1',
          originId: 'origin1',
          roasting_job_lots: [
            {
              sequence: 1,
              quantityKg: 100,
              inventory_lots: {
                id: 'lot1',
                lotNo: 'LOT-2026-0001',
                availableWeightKg: 150,
                grade: 'PREMIUM',
                coffee_origins: { name: 'Ethiopian Yirgacheffe' },
              },
            },
          ],
          coffee_origins: { name: 'Ethiopian Yirgacheffe' },
        },
      };

      mockPrismaService.roastingBatch.findUnique.mockResolvedValue(mockBatch);
      mockPrismaService.roastYieldStandard.findUnique.mockResolvedValue({
        roastLevel: 'MEDIUM',
        expectedYieldPct: 86,
        minYieldPct: 83,
      });
      mockPrismaService.inventoryLot.count.mockResolvedValue(50);

      let greenLotUpdated = false;
      let roastedLotCreated = false;
      let ledgerEntriesCreated = 0;

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            update: jest.fn((data) => {
              greenLotUpdated = true;
              expect(data.data.availableWeightKg).toBe(50); // 150 - 100
              return Promise.resolve({});
            }),
            count: jest.fn().mockResolvedValue(50),
            create: jest.fn((data) => {
              roastedLotCreated = true;
              expect(data.data.type).toBe('ROASTED');
              expect(data.data.totalWeightKg).toBe(86);
              expect(data.data.roastLevel).toBe('MEDIUM');
              expect(data.data.grade).toBe('PREMIUM');
              return Promise.resolve({
                id: 'output-lot-1',
                lotNo: 'LOT-2026-0051',
              });
            }),
          },
          inventoryLedger: {
            create: jest.fn(() => {
              ledgerEntriesCreated++;
              return Promise.resolve({});
            }),
          },
          roastingBatch: {
            update: jest.fn(() =>
              Promise.resolve({
                ...mockBatch,
                status: 'COMPLETED',
                outputLotId: 'output-lot-1',
                yieldPercent: 86,
              })
            ),
          },
          roastingJob: {
            update: jest.fn(() => Promise.resolve({})),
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
      const result = await service.completeBatch('batch1', {
        roastedOutputKg: 86,
        warehouseId: 'wh1',
      });

      // Assert
      expect(greenLotUpdated).toBe(true);
      expect(roastedLotCreated).toBe(true);
      expect(ledgerEntriesCreated).toBe(2); // 1 OUT (green), 1 IN (roasted)
      expect(result.yieldPercent).toBe(86);
      expect(result.outputLot.lotNo).toBe('LOT-2026-0051');
      expect(result.isAbnormalLoss).toBe(false);
    });

    it('should handle multi-lot roasting with FIFO deduction', async () => {
      // Arrange: Multiple green lots
      const mockBatch = {
        id: 'batch1',
        batchNo: 'RB-2026-001',
        greenInputKg: 150, // Need 150kg from 2 lots
        roastLevel: 'DARK',
        roastingJobId: 'job1',
        status: 'IN_PROGRESS',
        roasting_jobs: {
          id: 'job1',
          originId: 'origin1',
          roasting_job_lots: [
            {
              sequence: 1, // FIRST (FIFO)
              quantityKg: 100,
              inventory_lots: {
                id: 'lot1',
                lotNo: 'LOT-2026-0001',
                availableWeightKg: 100,
                grade: 'GRADE_1',
                coffee_origins: { name: 'Colombian' },
              },
            },
            {
              sequence: 2, // SECOND
              quantityKg: 50,
              inventory_lots: {
                id: 'lot2',
                lotNo: 'LOT-2026-0002',
                availableWeightKg: 80,
                grade: 'GRADE_2', // Lower grade
                coffee_origins: { name: 'Colombian' },
              },
            },
          ],
          coffee_origins: { name: 'Colombian' },
        },
      };

      mockPrismaService.roastingBatch.findUnique.mockResolvedValue(mockBatch);
      mockPrismaService.roastYieldStandard.findUnique.mockResolvedValue({
        roastLevel: 'DARK',
        expectedYieldPct: 82,
        minYieldPct: 79,
      });
      mockPrismaService.inventoryLot.count.mockResolvedValue(100);

      let lot1Deducted = false;
      let lot2Deducted = false;
      const deductionOrder: string[] = [];

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            update: jest.fn((data) => {
              if (data.where.id === 'lot1') {
                lot1Deducted = true;
                deductionOrder.push('lot1');
                expect(data.data.availableWeightKg).toBe(0); // 100 - 100
              } else if (data.where.id === 'lot2') {
                lot2Deducted = true;
                deductionOrder.push('lot2');
                expect(data.data.availableWeightKg).toBe(30); // 80 - 50
              }
              return Promise.resolve({});
            }),
            count: jest.fn().mockResolvedValue(100),
            create: jest.fn((data) => {
              // Output should have lowest grade (GRADE_2)
              expect(data.data.grade).toBe('GRADE_2');
              return Promise.resolve({
                id: 'output-lot-1',
                lotNo: 'LOT-2026-0101',
              });
            }),
          },
          inventoryLedger: {
            create: jest.fn(() => Promise.resolve({})),
          },
          roastingBatch: {
            update: jest.fn(() =>
              Promise.resolve({
                ...mockBatch,
                status: 'COMPLETED',
              })
            ),
          },
          roastingJob: {
            update: jest.fn(() => Promise.resolve({})),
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
      const result = await service.completeBatch('batch1', {
        roastedOutputKg: 123, // 82% yield
        warehouseId: 'wh1',
      });

      // Assert
      expect(lot1Deducted).toBe(true);
      expect(lot2Deducted).toBe(true);
      expect(deductionOrder).toEqual(['lot1', 'lot2']); // FIFO order
      expect(result.deductionDetails).toHaveLength(2);
      expect(result.deductionDetails[0].lotNo).toBe('LOT-2026-0001');
      expect(result.deductionDetails[1].lotNo).toBe('LOT-2026-0002');
    });

    it('should detect abnormal loss and notify managers', async () => {
      // Arrange: Low yield scenario
      const mockBatch = {
        id: 'batch1',
        batchNo: 'RB-2026-001',
        greenInputKg: 100,
        roastLevel: 'LIGHT',
        roastingJobId: 'job1',
        status: 'IN_PROGRESS',
        roasting_jobs: {
          id: 'job1',
          originId: 'origin1',
          roasting_job_lots: [
            {
              sequence: 1,
              quantityKg: 100,
              inventory_lots: {
                id: 'lot1',
                lotNo: 'LOT-2026-0001',
                availableWeightKg: 100,
                grade: 'SPECIALTY',
                coffee_origins: { name: 'Ethiopian Yirgacheffe' },
              },
            },
          ],
          coffee_origins: { name: 'Ethiopian Yirgacheffe' },
        },
      };

      mockPrismaService.roastingBatch.findUnique.mockResolvedValue(mockBatch);
      mockPrismaService.roastYieldStandard.findUnique.mockResolvedValue({
        roastLevel: 'LIGHT',
        expectedYieldPct: 88,
        minYieldPct: 85, // Minimum threshold
      });

      let notificationSent = false;
      const mockManagers = [
        { id: 'mgr1' },
        { id: 'mgr2' },
      ];

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            update: jest.fn(() => Promise.resolve({})),
            count: jest.fn().mockResolvedValue(50),
            create: jest.fn(() =>
              Promise.resolve({
                id: 'output-lot-1',
                lotNo: 'LOT-2026-0051',
              })
            ),
          },
          inventoryLedger: {
            create: jest.fn(() => Promise.resolve({})),
          },
          roastingBatch: {
            update: jest.fn(() =>
              Promise.resolve({
                ...mockBatch,
                status: 'COMPLETED',
                yieldPercent: 80, // BELOW MINIMUM
              })
            ),
          },
          roastingJob: {
            update: jest.fn(() => Promise.resolve({})),
          },
          user: {
            findMany: jest.fn(() => Promise.resolve(mockManagers)),
          },
          notification: {
            create: jest.fn((data) => {
              notificationSent = true;
              expect(data.data.type).toBe('STOCK_ALERT');
              expect(data.data.title).toContain('Abnormal Roasting Loss');
              expect(data.data.message).toContain('80.00%'); // Actual yield
              expect(data.data.message).toContain('85%'); // Minimum
              return Promise.resolve({});
            }),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      const result = await service.completeBatch('batch1', {
        roastedOutputKg: 80, // Only 80% yield - ABNORMAL
        warehouseId: 'wh1',
      });

      // Assert
      expect(result.isAbnormalLoss).toBe(true);
      expect(result.expectedYield).toBe(88);
      expect(result.message).toContain('abnormal loss');
      expect(notificationSent).toBe(true);
    });

    it('should REJECT when insufficient green coffee available', async () => {
      // Arrange: Not enough available inventory
      const mockBatch = {
        id: 'batch1',
        batchNo: 'RB-2026-001',
        greenInputKg: 100,
        roastLevel: 'MEDIUM',
        roastingJobId: 'job1',
        status: 'IN_PROGRESS',
        roasting_jobs: {
          id: 'job1',
          originId: 'origin1',
          roasting_job_lots: [
            {
              sequence: 1,
              quantityKg: 100,
              inventory_lots: {
                id: 'lot1',
                lotNo: 'LOT-2026-0001',
                availableWeightKg: 60, // ONLY 60kg available, need 100kg
                grade: 'PREMIUM',
                coffee_origins: { name: 'Colombian' },
              },
            },
          ],
          coffee_origins: { name: 'Colombian' },
        },
      };

      mockPrismaService.roastingBatch.findUnique.mockResolvedValue(mockBatch);
      mockPrismaService.roastYieldStandard.findUnique.mockResolvedValue(null);

      const mockTransaction = jest.fn((callback) => {
        return callback({
          inventoryLot: {
            update: jest.fn(() => Promise.resolve({})),
            count: jest.fn(),
            create: jest.fn(),
          },
          inventoryLedger: {
            create: jest.fn(() => Promise.resolve({})),
          },
          roastingBatch: {
            update: jest.fn(),
          },
          roastingJob: {
            update: jest.fn(),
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

      // Act & Assert
      await expect(
        service.completeBatch('batch1', {
          roastedOutputKg: 86,
          warehouseId: 'wh1',
        })
      ).rejects.toThrow('Insufficient green coffee inventory');

      await expect(
        service.completeBatch('batch1', {
          roastedOutputKg: 86,
          warehouseId: 'wh1',
        })
      ).rejects.toThrow('Still need 40');
    });
  });

  describe('assignLotsToJob() - Multi-Lot Same-Origin', () => {
    it('should assign multiple lots to roasting job with FIFO sequence', async () => {
      // Arrange
      const mockJob = {
        id: 'job1',
        originId: 'origin1',
        status: 'SCHEDULED',
        coffee_origins: { name: 'Ethiopian' },
      };

      const mockLots = [
        {
          id: 'lot1',
          lotNo: 'LOT-2026-0001',
          type: 'GREEN',
          originId: 'origin1',
          availableWeightKg: 100,
          coffee_origins: { name: 'Ethiopian' },
        },
        {
          id: 'lot2',
          lotNo: 'LOT-2026-0002',
          type: 'GREEN',
          originId: 'origin1',
          availableWeightKg: 80,
          coffee_origins: { name: 'Ethiopian' },
        },
      ];

      mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);

      let assignmentsCreated = 0;
      const sequences: number[] = [];

      const mockTransaction = jest.fn((callback) => {
        return callback({
          roastingJobLot: {
            deleteMany: jest.fn(() => Promise.resolve({})),
            create: jest.fn((data) => {
              assignmentsCreated++;
              sequences.push(data.data.sequence);
              const lot = mockLots.find(l => l.id === data.data.inventoryLotId);
              return Promise.resolve({
                ...data.data,
                inventory_lots: lot,
              });
            }),
          },
        });
      });

      mockPrismaService.$transaction.mockImplementation(mockTransaction);

      // Act
      const result = await service.assignLotsToJob('job1', [
        { lotId: 'lot1', quantityKg: 60 },
        { lotId: 'lot2', quantityKg: 50 },
      ]);

      // Assert
      expect(assignmentsCreated).toBe(2);
      expect(sequences).toEqual([1, 2]); // FIFO sequence
      expect(result.success).toBe(true);
      expect(result.totalQuantity).toBe(110);
      expect(result.assignedLots).toHaveLength(2);
    });

    it('should REJECT assigning lots from different origin', async () => {
      // Arrange
      const mockJob = {
        id: 'job1',
        originId: 'origin1',
        status: 'SCHEDULED',
        coffee_origins: { name: 'Ethiopian' },
      };

      const mockLots = [
        {
          id: 'lot1',
          lotNo: 'LOT-2026-0001',
          type: 'GREEN',
          originId: 'origin1', // Correct
          coffee_origins: { name: 'Ethiopian' },
        },
        {
          id: 'lot2',
          lotNo: 'LOT-2026-0002',
          type: 'GREEN',
          originId: 'origin2', // WRONG ORIGIN
          coffee_origins: { name: 'Colombian' },
        },
      ];

      mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);

      // Act & Assert
      await expect(
        service.assignLotsToJob('job1', [
          { lotId: 'lot1', quantityKg: 50 },
          { lotId: 'lot2', quantityKg: 50 },
        ])
      ).rejects.toThrow('All lots must be from origin: Ethiopian');
    });

    it('should REJECT assigning non-GREEN coffee lots', async () => {
      // Arrange
      const mockJob = {
        id: 'job1',
        originId: 'origin1',
        status: 'SCHEDULED',
        coffee_origins: { name: 'Ethiopian' },
      };

      const mockLots = [
        {
          id: 'lot1',
          lotNo: 'LOT-2026-0001',
          type: 'ROASTED', // WRONG TYPE
          originId: 'origin1',
          coffee_origins: { name: 'Ethiopian' },
        },
      ];

      mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);

      // Act & Assert
      await expect(
        service.assignLotsToJob('job1', [{ lotId: 'lot1', quantityKg: 50 }])
      ).rejects.toThrow('Cannot use non-green coffee lots');
    });

    it('should REJECT when quantity exceeds available inventory', async () => {
      // Arrange
      const mockJob = {
        id: 'job1',
        originId: 'origin1',
        status: 'SCHEDULED',
        coffee_origins: { name: 'Ethiopian' },
      };

      const mockLots = [
        {
          id: 'lot1',
          lotNo: 'LOT-2026-0001',
          type: 'GREEN',
          originId: 'origin1',
          availableWeightKg: 50, // Only 50kg available
          coffee_origins: { name: 'Ethiopian' },
        },
      ];

      mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);

      // Act & Assert
      await expect(
        service.assignLotsToJob('job1', [
          { lotId: 'lot1', quantityKg: 100 }, // Trying to allocate 100kg
        ])
      ).rejects.toThrow('only has 50 kg available');
    });
  });
});
