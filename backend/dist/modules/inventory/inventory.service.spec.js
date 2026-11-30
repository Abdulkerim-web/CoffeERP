"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const inventory_service_1 = require("./inventory.service");
const prisma_service_1 = require("../../prisma/prisma.service");
describe('InventoryService - Reserve Stock Management', () => {
    let service;
    let prisma;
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
        const module = await testing_1.Test.createTestingModule({
            providers: [
                inventory_service_1.InventoryService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(inventory_service_1.InventoryService);
        prisma = module.get(prisma_service_1.PrismaService);
    });
    afterEach(() => {
        jest.clearAllMocks();
    });
    describe('getReserveStockStatus()', () => {
        it('should return comprehensive status with health scoring', async () => {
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
                    availableWeightKg: 25,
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
                    availableWeightKg: 5,
                    isActive: true,
                    createdAt: new Date('2026-01-05'),
                    grade: 'PREMIUM',
                    coffee_origins: { name: 'Ethiopian Yirgacheffe' },
                },
            ];
            mockPrismaService.reserveStockTarget.findMany.mockResolvedValue(mockTargets);
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockInventory);
            const result = await service.getReserveStockStatus();
            expect(result.summary.totalTargets).toBe(2);
            expect(result.summary.criticalCount).toBe(1);
            expect(result.summary.healthyCount).toBe(1);
            expect(result.targets).toHaveLength(2);
            const mediumTarget = result.targets.find(t => t.roastLevel === 'MEDIUM');
            expect(mediumTarget).toBeDefined();
            expect(mediumTarget.status).toBe('HEALTHY');
            expect(mediumTarget.currentStock).toBe(25);
            expect(mediumTarget.shortfall).toBe(0);
            expect(mediumTarget.healthScore).toBeGreaterThanOrEqual(100);
            const darkTarget = result.targets.find(t => t.roastLevel === 'DARK');
            expect(darkTarget).toBeDefined();
            expect(darkTarget.status).toBe('CRITICAL');
            expect(darkTarget.priority).toBe('URGENT');
            expect(darkTarget.currentStock).toBe(5);
            expect(darkTarget.shortfall).toBe(15);
            expect(darkTarget.healthScore).toBeLessThan(30);
        });
        it('should identify status levels correctly', async () => {
            const scenarios = [
                { stock: 0, target: 20, expectedStatus: 'CRITICAL', expectedPriority: 'URGENT' },
                { stock: 4, target: 20, expectedStatus: 'CRITICAL', expectedPriority: 'URGENT' },
                { stock: 8, target: 20, expectedStatus: 'LOW', expectedPriority: 'HIGH' },
                { stock: 12, target: 20, expectedStatus: 'WARNING', expectedPriority: 'MEDIUM' },
                { stock: 18, target: 20, expectedStatus: 'OK', expectedPriority: 'LOW' },
                { stock: 22, target: 20, expectedStatus: 'HEALTHY', expectedPriority: 'NONE' },
                { stock: 35, target: 20, expectedStatus: 'SURPLUS', expectedPriority: 'NONE' },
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
            const mockTargets = [{
                    id: 'target1',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    targetKg: 20,
                    isActive: true,
                    coffee_origins: { name: 'Ethiopian' },
                }];
            const mockInventory = [
                {
                    id: 'lot1',
                    lotNo: 'LOT-001',
                    type: 'ROASTED',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    availableWeightKg: 8,
                    isActive: true,
                    createdAt: new Date('2026-01-01'),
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
                    createdAt: new Date('2026-01-10'),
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
                    createdAt: new Date('2026-01-15'),
                    grade: 'PREMIUM',
                    coffee_origins: { name: 'Ethiopian' },
                },
            ];
            mockPrismaService.reserveStockTarget.findMany.mockResolvedValue(mockTargets);
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockInventory);
            const result = await service.getReserveStockStatus();
            const lots = result.targets[0].lots;
            expect(lots).toHaveLength(3);
            expect(lots[0].lotNo).toBe('LOT-001');
            expect(lots[1].lotNo).toBe('LOT-002');
            expect(lots[2].lotNo).toBe('LOT-003');
            expect(lots[0].ageInDays).toBeGreaterThan(lots[2].ageInDays);
        });
    });
    describe('getReplenishmentRecommendations()', () => {
        it('should return empty recommendations when all stock is healthy', async () => {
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
                    availableWeightKg: 25,
                    isActive: true,
                    createdAt: new Date(),
                    coffee_origins: { name: 'Ethiopian' },
                }]);
            const result = await service.getReplenishmentRecommendations();
            expect(result.recommendations).toHaveLength(0);
            expect(result.message).toContain('healthy');
        });
        it('should calculate green coffee needed based on roast level yield', async () => {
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
                    .mockResolvedValueOnce([{
                        id: 'lot1',
                        lotNo: 'LOT-001',
                        type: 'ROASTED',
                        originId: 'origin1',
                        roastLevel: scenario.roastLevel,
                        availableWeightKg: 10,
                        isActive: true,
                        createdAt: new Date(),
                        coffee_origins: { name: 'Ethiopian' },
                    }])
                    .mockResolvedValueOnce([{
                        id: 'green1',
                        lotNo: 'LOT-GREEN-001',
                        type: 'GREEN',
                        originId: 'origin1',
                        availableWeightKg: 50,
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
            mockPrismaService.reserveStockTarget.findMany.mockResolvedValue([{
                    id: 'target1',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    targetKg: 20,
                    isActive: true,
                    coffee_origins: { name: 'Ethiopian' },
                }]);
            mockPrismaService.inventoryLot.findMany
                .mockResolvedValueOnce([{
                    id: 'roasted1',
                    lotNo: 'LOT-ROASTED-001',
                    type: 'ROASTED',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    availableWeightKg: 5,
                    isActive: true,
                    createdAt: new Date(),
                    coffee_origins: { name: 'Ethiopian' },
                }])
                .mockResolvedValueOnce([
                {
                    id: 'green1',
                    lotNo: 'LOT-GREEN-001',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 8,
                    isActive: true,
                    createdAt: new Date('2026-01-01'),
                },
                {
                    id: 'green2',
                    lotNo: 'LOT-GREEN-002',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 12,
                    isActive: true,
                    createdAt: new Date('2026-01-05'),
                },
                {
                    id: 'green3',
                    lotNo: 'LOT-GREEN-003',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 10,
                    isActive: true,
                    createdAt: new Date('2026-01-10'),
                },
            ]);
            const result = await service.getReplenishmentRecommendations();
            const allocations = result.recommendations[0].allocatedLots;
            expect(allocations[0].lotNo).toBe('LOT-GREEN-001');
            expect(allocations[0].allocateQty).toBe(8);
            expect(allocations[1].lotNo).toBe('LOT-GREEN-002');
            expect(allocations[1].allocateQty).toBeGreaterThan(0);
        });
        it('should identify blocked recommendations when insufficient green coffee', async () => {
            mockPrismaService.reserveStockTarget.findMany.mockResolvedValue([{
                    id: 'target1',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    targetKg: 20,
                    isActive: true,
                    coffee_origins: { name: 'Ethiopian' },
                }]);
            mockPrismaService.inventoryLot.findMany
                .mockResolvedValueOnce([{
                    id: 'roasted1',
                    lotNo: 'LOT-ROASTED-001',
                    type: 'ROASTED',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    availableWeightKg: 0,
                    isActive: true,
                    createdAt: new Date(),
                    coffee_origins: { name: 'Ethiopian' },
                }])
                .mockResolvedValueOnce([{
                    id: 'green1',
                    lotNo: 'LOT-GREEN-001',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 5,
                    isActive: true,
                    createdAt: new Date(),
                }]);
            const result = await service.getReplenishmentRecommendations();
            expect(result.recommendations).toHaveLength(1);
            expect(result.recommendations[0].canFulfill).toBe(false);
            expect(result.recommendations[0].action).toContain('BLOCKED');
            expect(result.recommendations[0].action).toContain('Purchase required');
            expect(result.summary?.blockedCount).toBe(1);
        });
        it('should sort recommendations by priority and urgency', async () => {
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
                .mockResolvedValueOnce([
                {
                    id: 'r1',
                    lotNo: 'LOT-R-001',
                    type: 'ROASTED',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    availableWeightKg: 15,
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
                    availableWeightKg: 3,
                    isActive: true,
                    createdAt: new Date(),
                    coffee_origins: { name: 'Colombian' },
                },
            ])
                .mockResolvedValue([{
                    id: 'g1',
                    lotNo: 'LOT-G-001',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 50,
                    isActive: true,
                    createdAt: new Date(),
                }]);
            const result = await service.getReplenishmentRecommendations();
            expect(result.recommendations).toHaveLength(2);
            expect(result.recommendations[0].priority).toBe('URGENT');
            expect(result.recommendations[1].priority).toBe('MEDIUM');
        });
    });
    describe('allocateInventoryFIFO()', () => {
        it('should allocate inventory using FIFO (oldest first)', async () => {
            const mockLots = [
                {
                    id: 'lot2',
                    lotNo: 'LOT-001',
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    type: 'ROASTED',
                    availableWeightKg: 15,
                    isActive: true,
                    createdAt: new Date('2026-01-01'),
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
                    createdAt: new Date('2026-01-10'),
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
                    createdAt: new Date('2026-01-15'),
                    grade: 'PREMIUM',
                    coffee_origins: { name: 'Ethiopian' },
                },
            ];
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);
            const result = await service.allocateInventoryFIFO('origin1', 'MEDIUM', 20);
            expect(result.fullyAllocated).toBe(true);
            expect(result.allocated).toBe(20);
            expect(result.shortfall).toBe(0);
            expect(result.allocations).toHaveLength(2);
            expect(result.allocations[0].lotNo).toBe('LOT-001');
            expect(result.allocations[0].allocated).toBe(15);
            expect(result.allocations[1].lotNo).toBe('LOT-002');
            expect(result.allocations[1].allocated).toBe(5);
        });
        it('should report shortfall when insufficient inventory', async () => {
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
            const result = await service.allocateInventoryFIFO('origin1', 'MEDIUM', 20);
            expect(result.fullyAllocated).toBe(false);
            expect(result.allocated).toBe(8);
            expect(result.shortfall).toBe(12);
        });
    });
    describe('CRUD Operations', () => {
        it('should prevent creating duplicate reserve targets', async () => {
            mockPrismaService.reserveStockTarget.findUnique.mockResolvedValue({
                id: 'existing',
                originId: 'origin1',
                roastLevel: 'MEDIUM',
                targetKg: 20,
            });
            await expect(service.createReserveTarget('origin1', 'MEDIUM', 20)).rejects.toThrow('already exists');
        });
        it('should prevent negative target quantities', async () => {
            await expect(service.updateReserveTarget('target1', -5)).rejects.toThrow('cannot be negative');
        });
    });
});
//# sourceMappingURL=inventory.service.spec.js.map