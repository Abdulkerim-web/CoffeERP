"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const packaging_service_1 = require("./packaging.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
describe('PackagingService - Production Loop', () => {
    let service;
    let prisma;
    const mockPrismaService = {
        packingJob: {
            count: jest.fn(),
            aggregate: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
        packingJobLot: {
            create: jest.fn(),
            update: jest.fn(),
        },
        packingMaterial: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
        },
        packingMaterialUsage: {
            create: jest.fn(),
        },
        packageSize: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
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
        warehouse: {
            findFirst: jest.fn(),
        },
        user: {
            findFirst: jest.fn(),
        },
        $transaction: jest.fn(),
    };
    beforeEach(async () => {
        jest.clearAllMocks();
        const module = await testing_1.Test.createTestingModule({
            providers: [
                packaging_service_1.PackagingService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(packaging_service_1.PackagingService);
        prisma = module.get(prisma_service_1.PrismaService);
    });
    describe('getStats()', () => {
        it('should aggregate completed jobs, produced bags, materials, and finished goods stock', async () => {
            mockPrismaService.packingJob.count
                .mockResolvedValueOnce(15)
                .mockResolvedValueOnce(3)
                .mockResolvedValueOnce(2)
                .mockResolvedValueOnce(9)
                .mockResolvedValueOnce(1);
            mockPrismaService.packingJob.aggregate
                .mockResolvedValueOnce({
                _sum: {
                    actualPackagedWeightKg: 450,
                    actualCoffeeConsumedKg: 456,
                    actualQuantity: 450,
                    damagedPackages: 6,
                    coffeeLossKg: 6,
                },
                _avg: { yieldPercent: 98.7, lossPercent: 1.3 },
            })
                .mockResolvedValueOnce({ _sum: { actualQuantity: 300, actualPackagedWeightKg: 300 } })
                .mockResolvedValueOnce({ _sum: { actualQuantity: 150, actualPackagedWeightKg: 150 } });
            mockPrismaService.packingMaterial.findMany.mockResolvedValueOnce([
                { id: 'm1', name: 'Transparent plastic packaging', unit: 'bags', stockQty: 4000, reorderLevel: 500, unitCost: 15, isActive: true },
            ]);
            mockPrismaService.inventoryLot.aggregate.mockResolvedValueOnce({
                _sum: { availableWeightKg: 400, totalWeightKg: 450, packageCount: 400 },
                _count: { id: 8 },
            });
            const stats = await service.getStats();
            expect(stats.totalJobs).toBe(15);
            expect(stats.completedJobs).toBe(9);
            expect(stats.totalPackagesProduced).toBe(450);
            expect(stats.wholeBeanPackagesProduced).toBe(300);
            expect(stats.groundPackagesProduced).toBe(150);
            expect(stats.totalCoffeePackagedKg).toBe(450);
            expect(stats.totalCoffeeLossKg).toBe(6);
            expect(stats.finishedGoodsStock.availableKg).toBe(400);
        });
    });
    describe('getEligibleBulkLots()', () => {
        it('should query ROASTED lots when productForm is WHOLE_BEAN', async () => {
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', availableWeightKg: 50 },
            ]);
            const lots = await service.getEligibleBulkLots('WHOLE_BEAN', 'origin-1', client_1.RoastLevel.MEDIUM);
            expect(mockPrismaService.inventoryLot.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: expect.objectContaining({
                    type: 'ROASTED',
                    isActive: true,
                    availableWeightKg: { gt: 0 },
                    originId: 'origin-1',
                    roastLevel: client_1.RoastLevel.MEDIUM,
                }),
            }));
            expect(lots).toHaveLength(1);
        });
        it('should query GROUND lots when productForm is GROUND', async () => {
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-g1', lotNo: 'GRD-01', type: 'GROUND', availableWeightKg: 30 },
            ]);
            const lots = await service.getEligibleBulkLots('GROUND', 'origin-1', client_1.RoastLevel.MEDIUM);
            expect(mockPrismaService.inventoryLot.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: expect.objectContaining({
                    type: 'GROUND',
                    isActive: true,
                }),
            }));
            expect(lots).toHaveLength(1);
        });
    });
    describe('create() - Strict Business Rules & Stock Reservation', () => {
        const validDto = {
            productForm: 'WHOLE_BEAN',
            originId: 'origin-yirg',
            roastLevel: client_1.RoastLevel.MEDIUM,
            packageSizeId: 'size-1kg',
            materialId: 'mat-standard',
            plannedQuantity: 50,
            lots: [
                { lotId: 'lot-r1', quantityKg: 30 },
                { lotId: 'lot-r2', quantityKg: 20 },
            ],
        };
        it('should reject plannedQuantity <= 0', async () => {
            await expect(service.create({ ...validDto, plannedQuantity: 0 })).rejects.toThrow(common_1.BadRequestException);
        });
        it('should reject non-existent package size', async () => {
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce(null);
            await expect(service.create(validDto)).rejects.toThrow(/Package size ID/i);
        });
        it('should reject when packaging material stock is insufficient', async () => {
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce({ id: 'size-1kg', name: '1kg', weightKg: 1.0 });
            mockPrismaService.packingMaterial.findUnique.mockResolvedValueOnce({
                id: 'mat-standard',
                name: 'Standard packaging',
                unit: 'bags',
                stockQty: 30,
            });
            await expect(service.create(validDto)).rejects.toThrow(/Insufficient packaging material in stock/i);
        });
        it('should reject when productForm WHOLE_BEAN attempts to consume GROUND coffee', async () => {
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce({ id: 'size-1kg', name: '1kg', weightKg: 1.0 });
            mockPrismaService.packingMaterial.findUnique.mockResolvedValueOnce({ id: 'mat-standard', name: 'Standard', stockQty: 500, unit: 'bags' });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-yirg', name: 'Yirgacheffe' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-G1', type: 'GROUND', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 30, coffee_origins: { name: 'Yirgacheffe' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 20, coffee_origins: { name: 'Yirgacheffe' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/Product form mismatch/i);
        });
        it('should reject mixing different coffee origins (Single-Origin Rule)', async () => {
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce({ id: 'size-1kg', name: '1kg', weightKg: 1.0 });
            mockPrismaService.packingMaterial.findUnique.mockResolvedValueOnce({ id: 'mat-standard', name: 'Standard', stockQty: 500, unit: 'bags' });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-yirg', name: 'Yirgacheffe' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 30, coffee_origins: { name: 'Yirgacheffe' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-sidama', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 20, coffee_origins: { name: 'Sidama' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/Origin mismatch: Packaging jobs cannot mix different coffee origins/i);
        });
        it('should reject mixing different roast levels (Same-Roast-Level Rule)', async () => {
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce({ id: 'size-1kg', name: '1kg', weightKg: 1.0 });
            mockPrismaService.packingMaterial.findUnique.mockResolvedValueOnce({ id: 'mat-standard', name: 'Standard', stockQty: 500, unit: 'bags' });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-yirg', name: 'Yirgacheffe' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 30, coffee_origins: { name: 'Yirgacheffe' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.DARK, availableWeightKg: 20, coffee_origins: { name: 'Yirgacheffe' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/Roast level mismatch: Packaging jobs cannot mix different roast levels/i);
        });
        it('should reject allocation exceeding available stock in a lot', async () => {
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce({ id: 'size-1kg', name: '1kg', weightKg: 1.0 });
            mockPrismaService.packingMaterial.findUnique.mockResolvedValueOnce({ id: 'mat-standard', name: 'Standard', stockQty: 500, unit: 'bags' });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-yirg', name: 'Yirgacheffe' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 10, coffee_origins: { name: 'Yirgacheffe' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 20, coffee_origins: { name: 'Yirgacheffe' } },
            ]);
            await expect(service.create(validDto)).rejects.toThrow(/exceeds available stock/i);
        });
        it('should atomically reserve bulk coffee stock and create packaging job', async () => {
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce({ id: 'size-1kg', name: '1kg', weightKg: 1.0 });
            mockPrismaService.packingMaterial.findUnique.mockResolvedValueOnce({ id: 'mat-standard', name: 'Standard', stockQty: 500, unit: 'bags' });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'origin-yirg', name: 'Yirgacheffe' });
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                { id: 'lot-r1', lotNo: 'LOT-R1', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 30, coffee_origins: { name: 'Yirgacheffe' } },
                { id: 'lot-r2', lotNo: 'LOT-R2', type: 'ROASTED', isActive: true, originId: 'origin-yirg', roastLevel: client_1.RoastLevel.MEDIUM, availableWeightKg: 20, coffee_origins: { name: 'Yirgacheffe' } },
            ]);
            mockPrismaService.$transaction.mockImplementation(async (callback) => {
                const tx = {
                    inventoryLot: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
                    packingJob: {
                        count: jest.fn().mockResolvedValue(10),
                        findFirst: jest.fn().mockResolvedValue({ jobNo: 'PKJ-2026-0010' }),
                        findUnique: jest.fn().mockResolvedValue(null),
                        create: jest.fn().mockResolvedValue({
                            id: 'job-p1',
                            jobNo: 'PKJ-2026-0011',
                            status: 'SCHEDULED',
                            productForm: 'WHOLE_BEAN',
                            totalWeightKg: 50,
                        }),
                    },
                    packingJobLot: { create: jest.fn().mockResolvedValue({ id: 'pjl-1' }) },
                };
                return callback(tx);
            });
            const res = await service.create(validDto, 'user-sk-1');
            expect(res.id).toBe('job-p1');
            expect(res.jobNo).toBe('PKJ-2026-0011');
            expect(res.status).toBe('SCHEDULED');
        });
    });
    describe('startJob()', () => {
        it('should reject non-existent job', async () => {
            mockPrismaService.packingJob.findUnique.mockResolvedValueOnce(null);
            await expect(service.startJob('job-unknown')).rejects.toThrow(common_1.NotFoundException);
        });
        it('should transition job to IN_PROGRESS', async () => {
            mockPrismaService.packingJob.findUnique.mockResolvedValueOnce({ id: 'j1', status: 'SCHEDULED' });
            mockPrismaService.packingJob.update.mockResolvedValueOnce({ id: 'j1', status: 'IN_PROGRESS' });
            const res = await service.startJob('j1', 'Burrs clean');
            expect(res.status).toBe('IN_PROGRESS');
        });
    });
    describe('complete() - Physical Mass Guard, Material Deduction & Finished Goods Creation', () => {
        const jobData = {
            id: 'job-1',
            jobNo: 'PKJ-2026-0001',
            productForm: 'WHOLE_BEAN',
            originId: 'origin-yirg',
            roastLevel: client_1.RoastLevel.MEDIUM,
            packageSizeId: 'size-1kg',
            materialId: 'mat-standard',
            totalWeightKg: 50,
            status: 'IN_PROGRESS',
            package_sizes: { id: 'size-1kg', name: '1kg', weightKg: 1.0 },
            packing_materials: { id: 'mat-standard', name: 'Standard', stockQty: 500, unit: 'bags' },
            packing_job_lots: [
                {
                    id: 'pjl-1',
                    allocatedKg: 50,
                    inventory_lots: {
                        id: 'lot-r1',
                        lotNo: 'LOT-R1',
                        totalWeightKg: 50,
                        reservedWeightKg: 50,
                        coffee_origins: { name: 'Yirgacheffe' },
                    },
                },
            ],
        };
        it('should reject when packaged output weight exceeds bulk coffee consumed (physical mass guard)', async () => {
            mockPrismaService.packingJob.findUnique.mockResolvedValueOnce(jobData);
            await expect(service.complete('job-1', {
                actualQuantity: 52,
                actualCoffeeConsumedKg: 50,
            })).rejects.toThrow(/cannot exceed bulk coffee consumed weight/i);
        });
        it('should complete packaging run, deduct packaging material, deduct bulk coffee, and create finished goods lot', async () => {
            mockPrismaService.packingJob.findUnique.mockResolvedValueOnce(jobData);
            mockPrismaService.warehouse.findFirst.mockResolvedValueOnce({ id: 'wh-finished', code: 'WH-FINISHED' });
            mockPrismaService.$transaction.mockImplementation(async (callback) => {
                const tx = {
                    packingJob: {
                        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                        update: jest.fn().mockResolvedValue({ id: 'job-1' }),
                    },
                    packingMaterial: { update: jest.fn().mockResolvedValue({ id: 'mat-standard' }) },
                    packingMaterialUsage: { create: jest.fn().mockResolvedValue({ id: 'pmu-1' }) },
                    inventoryLot: {
                        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                        findUnique: jest.fn().mockResolvedValue(null),
                        findFirst: jest.fn().mockResolvedValue({ lotNo: 'PKG-2026-0025' }),
                        count: jest.fn().mockResolvedValue(25),
                        create: jest.fn().mockResolvedValue({
                            id: 'lot-fg-1',
                            lotNo: 'PKG-2026-0026',
                            type: 'PACKED',
                            productForm: 'WHOLE_BEAN',
                            packageCount: 49,
                            totalWeightKg: 49.0,
                            availableWeightKg: 49.0,
                            warehouseId: 'wh-finished',
                        }),
                    },
                    packingJobLot: { update: jest.fn().mockResolvedValue({ id: 'pjl-1' }) },
                    inventoryLedger: { create: jest.fn().mockResolvedValue({ id: 'ledger-1' }) },
                };
                return callback(tx);
            });
            const res = await service.complete('job-1', {
                actualQuantity: 49,
                damagedPackages: 1,
                actualCoffeeConsumedKg: 50,
            });
            expect(res.status).toBe('COMPLETED');
            expect(res.actualQuantity).toBe(49);
            expect(res.damagedPackages).toBe(1);
            expect(res.actualPackagedWeightKg).toBe(49.0);
            expect(res.coffeeLossKg).toBe(1.0);
            expect(res.yieldPercent).toBe(98.0);
            expect(res.lossPercent).toBe(2.0);
            expect(res.finishedGoodsLot.type).toBe('PACKED');
            expect(res.finishedGoodsLot.packageCount).toBe(49);
            expect(res.finishedGoodsLot.lotNo).toBe('PKG-2026-0026');
        });
    });
    describe('cancel()', () => {
        it('should reject cancelling an already completed job', async () => {
            mockPrismaService.packingJob.findUnique.mockResolvedValueOnce({
                id: 'job-c1',
                status: 'COMPLETED',
                packing_job_lots: [],
            });
            await expect(service.cancel('job-c1')).rejects.toThrow(common_1.BadRequestException);
        });
        it('should release reserved bulk coffee stock and set status to CANCELLED', async () => {
            mockPrismaService.packingJob.findUnique.mockResolvedValueOnce({
                id: 'job-s1',
                jobNo: 'PKJ-2026-0005',
                status: 'SCHEDULED',
                packing_job_lots: [{ inventoryLotId: 'lot-r1', allocatedKg: 30 }],
            });
            mockPrismaService.$transaction.mockImplementation(async (callback) => {
                const tx = {
                    packingJob: { update: jest.fn().mockResolvedValue({ id: 'job-s1', status: 'CANCELLED' }) },
                    inventoryLot: { update: jest.fn().mockResolvedValue({ id: 'lot-r1' }) },
                };
                return callback(tx);
            });
            const res = await service.cancel('job-s1');
            expect(res.success).toBe(true);
            expect(res.message).toContain('cancelled');
        });
    });
});
//# sourceMappingURL=packaging.service.spec.js.map