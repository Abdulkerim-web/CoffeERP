"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const grinding_service_1 = require("./grinding.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
describe('GrindingService - Production Loop', () => {
    let service;
    let prisma;
    const mockPrismaService = {
        grindingJob: {
            count: jest.fn(),
            aggregate: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
        grindingJobLot: {
            create: jest.fn(),
            update: jest.fn(),
        },
        inventoryLot: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            count: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
            aggregate: jest.fn(),
        },
        inventoryLedger: {
            create: jest.fn(),
        },
        coffeeOrigin: {
            findUnique: jest.fn(),
        },
        machine: {
            findUnique: jest.fn(),
        },
        warehouse: {
            findFirst: jest.fn(),
        },
        $transaction: jest.fn(),
    };
    beforeEach(async () => {
        jest.clearAllMocks();
        const module = await testing_1.Test.createTestingModule({
            providers: [
                grinding_service_1.GrindingService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(grinding_service_1.GrindingService);
        prisma = module.get(prisma_service_1.PrismaService);
    });
    describe('getStats()', () => {
        it('should aggregate completed jobs, yield %, loss kg, and current stock', async () => {
            mockPrismaService.grindingJob.count
                .mockResolvedValueOnce(10)
                .mockResolvedValueOnce(3)
                .mockResolvedValueOnce(2)
                .mockResolvedValueOnce(4)
                .mockResolvedValueOnce(1);
            mockPrismaService.grindingJob.aggregate.mockResolvedValueOnce({
                _sum: { actualInputKg: 400, actualOutputKg: 392, lossKg: 8 },
                _avg: { yieldPercent: 98.0, lossPercent: 2.0 },
            });
            mockPrismaService.inventoryLot.aggregate
                .mockResolvedValueOnce({
                _sum: { availableWeightKg: 1500, totalWeightKg: 1700, reservedWeightKg: 200 },
                _count: { id: 5 },
            })
                .mockResolvedValueOnce({
                _sum: { availableWeightKg: 350, totalWeightKg: 350 },
                _count: { id: 3 },
            });
            const stats = await service.getStats();
            expect(stats.totalJobs).toBe(10);
            expect(stats.completedJobs).toBe(4);
            expect(stats.totalRoastedBeansUsedKg).toBe(400);
            expect(stats.totalGroundCoffeeProducedKg).toBe(392);
            expect(stats.totalGrindingLossKg).toBe(8);
            expect(stats.avgGrindingYieldPercent).toBe(98.0);
            expect(stats.roastedStock.availableKg).toBe(1500);
            expect(stats.groundStock.availableKg).toBe(350);
        });
    });
    describe('getEligibleRoastedLots()', () => {
        it('should query only ROASTED, active lots with availableWeightKg > 0', async () => {
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-1', lotNo: 'LOT-R1', type: 'ROASTED', availableWeightKg: 100 },
            ]);
            const lots = await service.getEligibleRoastedLots('origin-1', client_1.RoastLevel.MEDIUM);
            expect(mockPrismaService.inventoryLot.findMany).toHaveBeenCalledWith({
                where: {
                    type: 'ROASTED',
                    isActive: true,
                    availableWeightKg: { gt: 0 },
                    originId: 'origin-1',
                    roastLevel: client_1.RoastLevel.MEDIUM,
                },
                orderBy: { createdAt: 'asc' },
                include: expect.any(Object),
            });
            expect(lots).toHaveLength(1);
        });
    });
    describe('create() - Business Rules & Atomic Reservation', () => {
        const validDto = {
            originId: 'origin-sidama',
            roastLevel: client_1.RoastLevel.MEDIUM,
            plannedInputKg: 100,
            grindSize: 'ESPRESSO',
            lots: [
                { lotId: 'lot-r1', quantityKg: 60 },
                { lotId: 'lot-r2', quantityKg: 40 },
            ],
        };
        it('should reject plannedInputKg <= 0', async () => {
            await expect(service.create({ ...validDto, plannedInputKg: 0 })).rejects.toThrow(common_1.BadRequestException);
        });
        it('should reject empty lots array', async () => {
            await expect(service.create({ ...validDto, lots: [] })).rejects.toThrow(common_1.BadRequestException);
        });
        it('should reject non-existent coffee origin', async () => {
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce(null);
            await expect(service.create(validDto)).rejects.toThrow(/origin ID/i);
        });
        it('should reject when allocated lots are not found', async () => {
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-sidama', name: 'Sidama' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([{ id: 'lot-r1' }]);
            await expect(service.create(validDto)).rejects.toThrow(/could not be found/i);
        });
        it('should reject lots with type !== ROASTED', async () => {
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-sidama', name: 'Sidama' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-G1', type: 'GREEN', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/Only ROASTED/i);
        });
        it('should strictly reject mixing different coffee origins (Single-Origin Rule)', async () => {
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-sidama', name: 'Sidama' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-yirgacheffe', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Yirgacheffe' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/Origin mismatch: Grinding batches cannot mix different coffee origins/i);
        });
        it('should strictly reject mixing different roast levels (Same-Roast-Level Rule)', async () => {
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-sidama', name: 'Sidama' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.DARK, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/Roast level mismatch: Grinding batches cannot mix different roast levels/i);
        });
        it('should reject allocation exceeding available stock in a lot', async () => {
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-sidama', name: 'Sidama' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 40, coffee_origins: { name: 'Sidama' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/exceeds available stock/i);
        });
        it('should atomically reserve stock across multiple lots and create job', async () => {
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-sidama', name: 'Sidama' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 100, coffee_origins: { name: 'Sidama' } },
            ]);
            mockPrismaService.$transaction.mockImplementation(async (callback) => {
                const tx = {
                    inventoryLot: {
                        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                    },
                    grindingJob: {
                        count: jest.fn().mockResolvedValue(5),
                        create: jest.fn().mockResolvedValue({
                            id: 'job-new',
                            jobNo: 'GRD-JOB-2026-0006',
                            status: 'SCHEDULED',
                            plannedInputKg: 100,
                        }),
                    },
                    grindingJobLot: {
                        create: jest.fn().mockResolvedValue({ id: 'gjl-1' }),
                    },
                };
                return callback(tx);
            });
            const res = await service.create(validDto, 'user-operator-1');
            expect(res.id).toBe('job-new');
            expect(res.jobNo).toBe('GRD-JOB-2026-0006');
        });
    });
    describe('startJob()', () => {
        it('should reject non-existent job', async () => {
            mockPrismaService.grindingJob.findUnique.mockResolvedValueOnce(null);
            await expect(service.startJob('job-unknown')).rejects.toThrow(common_1.NotFoundException);
        });
        it('should reject starting an already completed job', async () => {
            mockPrismaService.grindingJob.findUnique.mockResolvedValueOnce({ id: 'j1', status: 'COMPLETED' });
            await expect(service.startJob('j1')).rejects.toThrow(common_1.BadRequestException);
        });
        it('should successfully transition job to IN_PROGRESS', async () => {
            mockPrismaService.grindingJob.findUnique.mockResolvedValueOnce({ id: 'j1', status: 'SCHEDULED', machineId: null, grindSize: 'ESPRESSO' });
            mockPrismaService.grindingJob.update.mockResolvedValueOnce({ id: 'j1', status: 'IN_PROGRESS' });
            const res = await service.startJob('j1', { grindSize: 'DRIP_FILTER' });
            expect(mockPrismaService.grindingJob.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'j1' },
                data: expect.objectContaining({ status: 'IN_PROGRESS', grindSize: 'DRIP_FILTER' }),
            }));
            expect(res.status).toBe('IN_PROGRESS');
        });
    });
    describe('completeJob() - Physical Output, Yield/Loss & Inventory Deduction', () => {
        const jobData = {
            id: 'job-1',
            jobNo: 'GRD-JOB-2026-0001',
            originId: 'origin-sidama',
            roastLevel: client_1.RoastLevel.MEDIUM,
            grindSize: 'ESPRESSO',
            plannedInputKg: 50,
            status: 'IN_PROGRESS',
            grinding_job_lots: [
                {
                    id: 'gjl-1',
                    allocatedKg: 50,
                    inventory_lots: {
                        id: 'lot-r1',
                        lotNo: 'LOT-R1',
                        totalWeightKg: 50,
                        reservedWeightKg: 50,
                        coffee_origins: { name: 'Sidama' },
                    },
                },
            ],
        };
        it('should reject when actual output weight exceeds actual input weight', async () => {
            mockPrismaService.grindingJob.findUnique.mockResolvedValueOnce(jobData);
            await expect(service.completeJob('job-1', { actualInputKg: 50, actualOutputKg: 52 })).rejects.toThrow(/cannot exceed roasted whole bean input weight/i);
        });
        it('should complete job, compute yield % and loss kg, deduct roasted stock, and create ground lot', async () => {
            mockPrismaService.grindingJob.findUnique.mockResolvedValueOnce(jobData);
            mockPrismaService.warehouse.findFirst.mockResolvedValueOnce({ id: 'wh-ground', code: 'WH-GROUND' });
            mockPrismaService.$transaction.mockImplementation(async (callback) => {
                const tx = {
                    grindingJob: {
                        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                        update: jest.fn().mockResolvedValue({ id: 'job-1', status: 'COMPLETED' }),
                    },
                    inventoryLot: {
                        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                        findUnique: jest.fn().mockResolvedValue({ id: 'lot-r1', totalWeightKg: 0 }),
                        count: jest.fn().mockResolvedValue(12),
                        create: jest.fn().mockResolvedValue({
                            id: 'lot-ground-1',
                            lotNo: 'GRD-2026-0013',
                            type: 'GROUND',
                            totalWeightKg: 49.2,
                            warehouseId: 'wh-ground',
                        }),
                    },
                    grindingJobLot: {
                        update: jest.fn().mockResolvedValue({ id: 'gjl-1' }),
                    },
                    inventoryLedger: {
                        create: jest.fn().mockResolvedValue({ id: 'ledger-1' }),
                    },
                };
                return callback(tx);
            });
            const res = await service.completeJob('job-1', {
                actualInputKg: 50,
                actualOutputKg: 49.2,
            });
            expect(res.status).toBe('COMPLETED');
            expect(res.actualInputKg).toBe(50);
            expect(res.actualOutputKg).toBe(49.2);
            expect(res.lossKg).toBe(0.8);
            expect(res.yieldPercent).toBe(98.4);
            expect(res.lossPercent).toBe(1.6);
            expect(res.outputLot.type).toBe('GROUND');
            expect(res.outputLot.lotNo).toBe('GRD-2026-0013');
        });
    });
    describe('cancelJob()', () => {
        it('should reject cancelling an already completed job', async () => {
            mockPrismaService.grindingJob.findUnique.mockResolvedValueOnce({
                id: 'job-comp',
                status: 'COMPLETED',
                grinding_job_lots: [],
            });
            await expect(service.cancelJob('job-comp')).rejects.toThrow(common_1.BadRequestException);
        });
        it('should release reserved stock and mark job CANCELLED', async () => {
            mockPrismaService.grindingJob.findUnique.mockResolvedValueOnce({
                id: 'job-sched',
                jobNo: 'GRD-JOB-2026-0002',
                status: 'SCHEDULED',
                grinding_job_lots: [{ inventoryLotId: 'lot-r1', allocatedKg: 30 }],
            });
            mockPrismaService.$transaction.mockImplementation(async (callback) => {
                const tx = {
                    grindingJob: { update: jest.fn().mockResolvedValue({ id: 'job-sched', status: 'CANCELLED' }) },
                    inventoryLot: { update: jest.fn().mockResolvedValue({ id: 'lot-r1' }) },
                };
                return callback(tx);
            });
            const res = await service.cancelJob('job-sched');
            expect(res.success).toBe(true);
            expect(res.message).toContain('cancelled');
        });
    });
});
//# sourceMappingURL=grinding.service.spec.js.map