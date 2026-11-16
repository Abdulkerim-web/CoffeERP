import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('InventoryService - Reserve Stock Management', () => {
  let service: InventoryService;
  let prisma: PrismaService;

  const mockPrismaService = {
    reserveStockTarget: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    inventoryLot: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    coffeeOrigin: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getReserveStockStatus()', () => {
    it('should return comprehensive status with health scoring', async () => {
      // Arrange: Mock targets and inventory
      const mockTargets = [
        {
          id: 'target1',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          targetKg: 20,
          isActive: true,
          coffee_origins: { name: 'Ethiopian Yirgacheffe' },
        },
        {
          id: 'target2',
          originId: 'origin1',
          roastLevel: 'DARK',
          targetKg: 20,
          isActive: true,
          coffee_origins: { name: 'Ethiopian Yirgacheffe' },
        },
      ];

      const mockInventory = [
        {
          id: 'lot1',
          lotNo: 'LOT-001',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          availableWeightKg: 25, // HEALTHY (125% of target)
          isActive: true,
          createdAt: new Date('2026-01-01'),
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian Yirgacheffe' },
        },
        {
          id: 'lot2',
          lotNo: 'LOT-002',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'DARK',
          availableWeightKg: 5, // CRITICAL (25% of target)
          isActive: true,
          createdAt: new Date('2026-01-05'),
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian Yirgacheffe' },
        },
      ];

      mockPrismaService.reserveStockTarget.findMany.mockResolvedValue(mockTargets);
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockInventory);

      // Act
      const result = await service.getReserveStockStatus();

      // Assert
      expect(result.summary.totalTargets).toBe(2);
      expect(result.summary.criticalCount).toBe(1); // DARK roast
      expect(result.summary.healthyCount).toBe(1); // MEDIUM roast
      expect(result.targets).toHaveLength(2);

      // Check HEALTHY status
      const mediumTarget = result.targets.find(t => t.roastLevel === 'MEDIUM');
      expect(mediumTarget).toBeDefined();
      expect(mediumTarget!.status).toBe('HEALTHY');
      expect(mediumTarget!.currentStock).toBe(25);
      expect(mediumTarget!.shortfall).toBe(0);
      expect(mediumTarget!.healthScore).toBeGreaterThanOrEqual(100);

      // Check CRITICAL status
      const darkTarget = result.targets.find(t => t.roastLevel === 'DARK');
      expect(darkTarget).toBeDefined();
      expect(darkTarget!.status).toBe('CRITICAL');
      expect(darkTarget!.priority).toBe('URGENT');
      expect(darkTarget!.currentStock).toBe(5);
      expect(darkTarget!.shortfall).toBe(15);
      expect(darkTarget!.healthScore).toBeLessThan(30);
    });

    it('should identify status levels correctly', async () => {
      // Test different stock levels and their status classifications
      const scenarios = [
        { stock: 0, target: 20, expectedStatus: 'CRITICAL', expectedPriority: 'URGENT' },
        { stock: 4, target: 20, expectedStatus: 'CRITICAL', expectedPriority: 'URGENT' }, // 20%
        { stock: 8, target: 20, expectedStatus: 'LOW', expectedPriority: 'HIGH' }, // 40%
        { stock: 12, target: 20, expectedStatus: 'WARNING', expectedPriority: 'MEDIUM' }, // 60%
        { stock: 18, target: 20, expectedStatus: 'OK', expectedPriority: 'LOW' }, // 90%
        { stock: 22, target: 20, expectedStatus: 'HEALTHY', expectedPriority: 'NONE' }, // 110%
        { stock: 35, target: 20, expectedStatus: 'SURPLUS', expectedPriority: 'NONE' }, // 175%
      ];

      for (const scenario of scenarios) {
        const mockTargets = [{
          id: 'target1',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          targetKg: scenario.target,
          isActive: true,
          coffee_origins: { name: 'Test Origin' },
        }];

        const mockInventory = scenario.stock > 0 ? [{
          id: 'lot1',
          lotNo: 'LOT-001',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          availableWeightKg: scenario.stock,
          isActive: true,
          createdAt: new Date(),
          coffee_origins: { name: 'Test Origin' },
        }] : [];

        mockPrismaService.reserveStockTarget.findMany.mockResolvedValue(mockTargets);
        mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockInventory);

        const result = await service.getReserveStockStatus();

        expect(result.targets[0].status).toBe(scenario.expectedStatus);
        expect(result.targets[0].priority).toBe(scenario.expectedPriority);
      }
    });

    it('should sort lots by age (FIFO) within each target', async () => {
      // Arrange
      const mockTargets = [{
        id: 'target1',
        originId: 'origin1',
        roastLevel: 'MEDIUM',
        targetKg: 20,
        isActive: true,
        coffee_origins: { name: 'Ethiopian' },
      }];

      // Mock data in PRE-SORTED order (oldest to newest) to simulate Prisma's orderBy
      const mockInventory = [
        {
          id: 'lot1',
          lotNo: 'LOT-001',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          availableWeightKg: 8,
          isActive: true,
          createdAt: new Date('2026-01-01'), // Oldest (first)
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian' },
        },
        {
          id: 'lot2',
          lotNo: 'LOT-002',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          availableWeightKg: 7,
          isActive: true,
          createdAt: new Date('2026-01-10'), // Middle
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian' },
        },
        {
          id: 'lot3',
          lotNo: 'LOT-003',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          availableWeightKg: 5,
          isActive: true,
          createdAt: new Date('2026-01-15'), // Newest (last)
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian' },
        },
      ];

      mockPrismaService.reserveStockTarget.findMany.mockResolvedValue(mockTargets);
      // Mock returns lots pre-sorted (oldest to newest) to simulate Prisma's orderBy: { createdAt: 'asc' }
      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockInventory);

      // Act
      const result = await service.getReserveStockStatus();

      // Assert: Lots should be sorted by age (oldest first) AFTER service processes them
      const lots = result.targets[0].lots;
      expect(lots).toHaveLength(3);
      expect(lots[0].lotNo).toBe('LOT-001'); // Oldest
      expect(lots[1].lotNo).toBe('LOT-002'); // Middle
      expect(lots[2].lotNo).toBe('LOT-003'); // Newest
      // Verify age ordering
      expect(lots[0].ageInDays).toBeGreaterThan(lots[2].ageInDays);
    });
  });

  describe('getReplenishmentRecommendations()', () => {
    it('should return empty recommendations when all stock is healthy', async () => {
      // Arrange: All stock above target
      mockPrismaService.reserveStockTarget.findMany.mockResolvedValue([{
        id: 'target1',
        originId: 'origin1',
        roastLevel: 'MEDIUM',
        targetKg: 20,
        isActive: true,
        coffee_origins: { name: 'Ethiopian' },
      }]);

      mockPrismaService.inventoryLot.findMany.mockResolvedValue([{
        id: 'lot1',
        lotNo: 'LOT-001',
        type: 'ROASTED',
        originId: 'origin1',
        roastLevel: 'MEDIUM',
        availableWeightKg: 25, // Above target
        isActive: true,
        createdAt: new Date(),
        coffee_origins: { name: 'Ethiopian' },
      }]);

      // Act
      const result = await service.getReplenishmentRecommendations();

      // Assert
      expect(result.recommendations).toHaveLength(0);
      expect(result.message).toContain('healthy');
    });

    it('should calculate green coffee needed based on roast level yield', async () => {
      // Arrange: Low roasted stock, sufficient green stock
      const scenarios = [
        { roastLevel: 'LIGHT', expectedYield: 0.88, shortfall: 10, greenNeeded: 11.36 },
        { roastLevel: 'MEDIUM', expectedYield: 0.86, shortfall: 10, greenNeeded: 11.63 },
        { roastLevel: 'MEDIUM_DARK', expectedYield: 0.84, shortfall: 10, greenNeeded: 11.90 },
        { roastLevel: 'DARK', expectedYield: 0.82, shortfall: 10, greenNeeded: 12.20 },
      ];

      for (const scenario of scenarios) {
        mockPrismaService.reserveStockTarget.findMany.mockResolvedValue([{
          id: 'target1',
          originId: 'origin1',
          roastLevel: scenario.roastLevel,
          targetKg: 20,
          isActive: true,
          coffee_origins: { name: 'Ethiopian' },
        }]);

        mockPrismaService.inventoryLot.findMany
          .mockResolvedValueOnce([{ // First call for roasted inventory (status check)
            id: 'lot1',
            lotNo: 'LOT-001',
            type: 'ROASTED',
            originId: 'origin1',
            roastLevel: scenario.roastLevel,
            availableWeightKg: 10, // 10kg shortfall
            isActive: true,
            createdAt: new Date(),
            coffee_origins: { name: 'Ethiopian' },
          }])
          .mockResolvedValueOnce([{ // Second call for green inventory (recommendations)
            id: 'green1',
            lotNo: 'LOT-GREEN-001',
            type: 'GREEN',
            originId: 'origin1',
            availableWeightKg: 50, // Sufficient
            isActive: true,
            createdAt: new Date(),
          }]);

        const result = await service.getReplenishmentRecommendations();

        expect(result.recommendations).toHaveLength(1);
        expect(result.recommendations[0].greenCoffeeNeeded).toBeCloseTo(scenario.greenNeeded, 1);
        expect(result.recommendations[0].expectedYield).toBe(`${scenario.expectedYield * 100}%`);
        expect(result.recommendations[0].canFulfill).toBe(true);
      }
    });

    it('should allocate green coffee using FIFO', async () => {
      // Arrange: Need 20kg green, have 3 lots
      mockPrismaService.reserveStockTarget.findMany.mockResolvedValue([{
        id: 'target1',
        originId: 'origin1',
        roastLevel: 'MEDIUM',
        targetKg: 20,
        isActive: true,
        coffee_origins: { name: 'Ethiopian' },
      }]);

      mockPrismaService.inventoryLot.findMany
        .mockResolvedValueOnce([{ // Roasted inventory (low)
          id: 'roasted1',
          lotNo: 'LOT-ROASTED-001',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          availableWeightKg: 5, // Shortfall: 15kg
          isActive: true,
          createdAt: new Date(),
          coffee_origins: { name: 'Ethiopian' },
        }])
        .mockResolvedValueOnce([ // Green inventory (FIFO order)
          {
            id: 'green1',
            lotNo: 'LOT-GREEN-001',
            type: 'GREEN',
            originId: 'origin1',
            availableWeightKg: 8,
            isActive: true,
            createdAt: new Date('2026-01-01'), // Oldest
          },
          {
            id: 'green2',
            lotNo: 'LOT-GREEN-002',
            type: 'GREEN',
            originId: 'origin1',
            availableWeightKg: 12,
            isActive: true,
            createdAt: new Date('2026-01-05'), // Middle
          },
          {
            id: 'green3',
            lotNo: 'LOT-GREEN-003',
            type: 'GREEN',
            originId: 'origin1',
            availableWeightKg: 10,
            isActive: true,
            createdAt: new Date('2026-01-10'), // Newest
          },
        ]);

      // Act
      const result = await service.getReplenishmentRecommendations();

      // Assert: Should allocate oldest lots first
      const allocations = result.recommendations[0].allocatedLots;
      expect(allocations[0].lotNo).toBe('LOT-GREEN-001'); // Oldest, allocate 8kg
      expect(allocations[0].allocateQty).toBe(8);
      expect(allocations[1].lotNo).toBe('LOT-GREEN-002'); // Second oldest, allocate remaining
      expect(allocations[1].allocateQty).toBeGreaterThan(0);
    });

    it('should identify blocked recommendations when insufficient green coffee', async () => {
      // Arrange: Need 20kg green, only have 5kg
      mockPrismaService.reserveStockTarget.findMany.mockResolvedValue([{
        id: 'target1',
        originId: 'origin1',
        roastLevel: 'MEDIUM',
        targetKg: 20,
        isActive: true,
        coffee_origins: { name: 'Ethiopian' },
      }]);

      mockPrismaService.inventoryLot.findMany
        .mockResolvedValueOnce([{ // Roasted (empty)
          id: 'roasted1',
          lotNo: 'LOT-ROASTED-001',
          type: 'ROASTED',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          availableWeightKg: 0, // Empty - need full 20kg
          isActive: true,
          createdAt: new Date(),
          coffee_origins: { name: 'Ethiopian' },
        }])
        .mockResolvedValueOnce([{ // Green (insufficient)
          id: 'green1',
          lotNo: 'LOT-GREEN-001',
          type: 'GREEN',
          originId: 'origin1',
          availableWeightKg: 5, // Only 5kg, need ~23kg
          isActive: true,
          createdAt: new Date(),
        }]);

      // Act
      const result = await service.getReplenishmentRecommendations();

      // Assert
      expect(result.recommendations).toHaveLength(1);
      expect(result.recommendations[0].canFulfill).toBe(false);
      expect(result.recommendations[0].action).toContain('BLOCKED');
      expect(result.recommendations[0].action).toContain('Purchase required');
      expect(result.summary?.blockedCount).toBe(1);
    });

    it('should sort recommendations by priority and urgency', async () => {
      // Arrange: Multiple targets with different priorities
      mockPrismaService.reserveStockTarget.findMany.mockResolvedValue([
        {
          id: 'target1',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          targetKg: 20,
          isActive: true,
          coffee_origins: { name: 'Ethiopian' },
        },
        {
          id: 'target2',
          originId: 'origin2',
          roastLevel: 'DARK',
          targetKg: 20,
          isActive: true,
          coffee_origins: { name: 'Colombian' },
        },
      ]);

      mockPrismaService.inventoryLot.findMany
        .mockResolvedValueOnce([ // Roasted inventory
          {
            id: 'r1',
            lotNo: 'LOT-R-001',
            type: 'ROASTED',
            originId: 'origin1',
            roastLevel: 'MEDIUM',
            availableWeightKg: 15, // WARNING (75%)
            isActive: true,
            createdAt: new Date(),
            coffee_origins: { name: 'Ethiopian' },
          },
          {
            id: 'r2',
            lotNo: 'LOT-R-002',
            type: 'ROASTED',
            originId: 'origin2',
            roastLevel: 'DARK',
            availableWeightKg: 3, // CRITICAL (15%)
            isActive: true,
            createdAt: new Date(),
            coffee_origins: { name: 'Colombian' },
          },
        ])
        .mockResolvedValue([{ // Green inventory (sufficient for all)
          id: 'g1',
          lotNo: 'LOT-G-001',
          type: 'GREEN',
          originId: 'origin1',
          availableWeightKg: 50,
          isActive: true,
          createdAt: new Date(),
        }]);

      // Act
      const result = await service.getReplenishmentRecommendations();

      // Assert: CRITICAL/URGENT should come first
      expect(result.recommendations).toHaveLength(2);
      expect(result.recommendations[0].priority).toBe('URGENT'); // Colombian DARK (3kg)
      expect(result.recommendations[1].priority).toBe('MEDIUM'); // Ethiopian MEDIUM (15kg)
    });
  });

  describe('allocateInventoryFIFO()', () => {
    it('should allocate inventory using FIFO (oldest first)', async () => {
      // Arrange
      // Mock data in PRE-SORTED order (oldest to newest) to simulate Prisma's orderBy: { createdAt: 'asc' }
      const mockLots = [
        {
          id: 'lot2',
          lotNo: 'LOT-001',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          type: 'ROASTED',
          availableWeightKg: 15,
          isActive: true,
          createdAt: new Date('2026-01-01'), // Oldest (use first)
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian' },
        },
        {
          id: 'lot3',
          lotNo: 'LOT-002',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          type: 'ROASTED',
          availableWeightKg: 12,
          isActive: true,
          createdAt: new Date('2026-01-10'), // Middle
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian' },
        },
        {
          id: 'lot1',
          lotNo: 'LOT-003',
          originId: 'origin1',
          roastLevel: 'MEDIUM',
          type: 'ROASTED',
          availableWeightKg: 10,
          isActive: true,
          createdAt: new Date('2026-01-15'), // Newest
          grade: 'PREMIUM',
          coffee_origins: { name: 'Ethiopian' },
        },
      ];

      mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);

      // Act: Allocate 20kg
      const result = await service.allocateInventoryFIFO('origin1', 'MEDIUM', 20);

      // Assert
      expect(result.fullyAllocated).toBe(true);
      expect(result.allocated).toBe(20);
      expect(result.shortfall).toBe(0);
      expect(result.allocations).toHaveLength(2);
      expect(result.allocations[0].lotNo).toBe('LOT-001'); // Oldest, take 15kg
      expect(result.allocations[0].allocated).toBe(15);
      expect(result.allocations[1].lotNo).toBe('LOT-002'); // Second oldest, take 5kg
      expect(result.allocations[1].allocated).toBe(5);
    });

    it('should report shortfall when insufficient inventory', async () => {
      // Arrange
      mockPrismaService.inventoryLot.findMany.mockResolvedValue([{
        id: 'lot1',
        lotNo: 'LOT-001',
        originId: 'origin1',
        roastLevel: 'MEDIUM',
        type: 'ROASTED',
        availableWeightKg: 8,
        isActive: true,
        createdAt: new Date(),
        coffee_origins: { name: 'Ethiopian' },
      }]);

      // Act: Request 20kg, only 8kg available
      const result = await service.allocateInventoryFIFO('origin1', 'MEDIUM', 20);

      // Assert
      expect(result.fullyAllocated).toBe(false);
      expect(result.allocated).toBe(8);
      expect(result.shortfall).toBe(12);
    });
  });

  describe('CRUD Operations', () => {
    it('should prevent creating duplicate reserve targets', async () => {
      // Arrange
      mockPrismaService.reserveStockTarget.findUnique.mockResolvedValue({
        id: 'existing',
        originId: 'origin1',
        roastLevel: 'MEDIUM',
        targetKg: 20,
      });

      // Act & Assert
      await expect(
        service.createReserveTarget('origin1', 'MEDIUM', 20)
      ).rejects.toThrow('already exists');
    });

    it('should prevent negative target quantities', async () => {
      // Act & Assert
      await expect(
        service.updateReserveTarget('target1', -5)
      ).rejects.toThrow('cannot be negative');
    });
  });
});
