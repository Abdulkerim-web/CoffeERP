"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const roasting_service_1 = require("./roasting.service");
const prisma_service_1 = require("../../prisma/prisma.service");
describe('RoastingService - Production Loop', () => {
    let service;
    let prisma;
    const mockPrismaService = {
        roastingBatch: {
            findUnique: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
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
            findUnique: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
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
        const module = await testing_1.Test.createTestingModule({
            providers: [
                roasting_service_1.RoastingService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(roasting_service_1.RoastingService);
        prisma = module.get(prisma_service_1.PrismaService);
    });
    afterEach(() => {
        jest.clearAllMocks();
    });
    describe('completeBatch() - Inventory Integration', () => {
        it('should REJECT completion when no lots are assigned to job', async () => {
            mockPrismaService.roastingBatch.findUnique.mockResolvedValue({
                id: 'batch1',
                batchNo: 'RB-2026-001',
                greenInputKg: 100,
                roastLevel: 'MEDIUM',
                status: 'IN_PROGRESS',
                roasting_jobs: {
                    id: 'job1',
                    originId: 'origin1',
                    roasting_job_lots: [],
                    coffee_origins: { name: 'Ethiopian Yirgacheffe' },
                },
            });
            mockPrismaService.roastingBatch.updateMany.mockResolvedValue({ count: 1 });
            mockPrismaService.$transaction.mockImplementation((callback) => {
                return callback(mockPrismaService);
            });
            await expect(service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' })).rejects.toThrow(common_1.BadRequestException);
            await expect(service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' })).rejects.toThrow('No inventory lots assigned');
        });
        it('should return existing completion result idempotently when already completed with output lot', async () => {
            mockPrismaService.roastingBatch.findUnique.mockResolvedValue({
                id: 'batch1',
                batchNo: 'RB-2026-001',
                greenInputKg: 100,
                roastedOutputKg: 86,
                yieldPercent: 86,
                roastLevel: 'MEDIUM',
                status: 'COMPLETED',
                outputLotId: 'output-lot-1',
                output_lot: {
                    id: 'output-lot-1',
                    lotNo: 'LOT-2026-0001',
                    totalWeightKg: 86,
                },
                roasting_jobs: {
                    coffee_origins: { name: 'Ethiopian Yirgacheffe' },
                    roasting_job_lots: [{ inventoryLotId: 'lot1', quantityKg: 100 }],
                },
            });
            const result = await service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' });
            expect(result.success).toBe(true);
            expect(result.alreadyCompleted).toBe(true);
            expect(result.roastedOutputKg).toBe(86);
            expect(result.outputLot.lotNo).toBe('LOT-2026-0001');
            expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
        });
        it('should REJECT completion when marked COMPLETED without an output lot (reconciliation required)', async () => {
            mockPrismaService.roastingBatch.findUnique.mockResolvedValue({
                id: 'batch1',
                batchNo: 'RB-2026-001',
                greenInputKg: 100,
                roastLevel: 'MEDIUM',
                status: 'COMPLETED',
                outputLotId: null,
                output_lot: null,
                roasting_jobs: {
                    roasting_job_lots: [{ inventoryLotId: 'lot1', quantityKg: 100 }],
                },
            });
            await expect(service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' })).rejects.toThrow('has no linked roasted output lot');
        });
        it('should handle concurrent completion claim idempotently without duplicating inventory', async () => {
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
                        { sequence: 1, quantityKg: 100, inventory_lots: { id: 'lot1', lotNo: 'LOT-G1', reservedWeightKg: 100, coffee_origins: { name: 'Yirgacheffe' } } },
                    ],
                    coffee_origins: { name: 'Yirgacheffe' },
                },
            };
            mockPrismaService.roastingBatch.findUnique.mockResolvedValueOnce(mockBatch);
            const createLotSpy = jest.fn();
            mockPrismaService.$transaction.mockImplementation((cb) => cb({
                roastingBatch: {
                    updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
                    findUnique: jest.fn(() => Promise.resolve({
                        ...mockBatch,
                        status: 'COMPLETED',
                        roastedOutputKg: 86,
                        yieldPercent: 86,
                        outputLotId: 'output-lot-1',
                        output_lot: { id: 'output-lot-1', lotNo: 'LOT-2026-0001', totalWeightKg: 86 },
                    })),
                },
                inventoryLot: { create: createLotSpy },
            }));
            const result = await service.completeBatch('batch1', { roastedOutputKg: 86, warehouseId: 'wh1' });
            expect(result.success).toBe(true);
            expect(result.alreadyCompleted).toBe(true);
            expect(createLotSpy).not.toHaveBeenCalled();
        });
        it('should deduct inventory using FIFO and create roasted lot', async () => {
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
                                totalWeightKg: 200,
                                availableWeightKg: 50,
                                reservedWeightKg: 150,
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
                        updateMany: jest.fn((params) => {
                            if (params.where?.id && params.where?.totalWeightKg?.gte && params.where?.reservedWeightKg?.gte) {
                                greenLotUpdated = true;
                            }
                            return Promise.resolve({ count: 1 });
                        }),
                        findUnique: jest.fn((params) => {
                            if (params.select?.totalWeightKg) {
                                return Promise.resolve({ totalWeightKg: 100 });
                            }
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
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        update: jest.fn(() => Promise.resolve({ ...mockBatch, status: 'COMPLETED', outputLotId: 'output-lot-1', yieldPercent: 86 })),
                        findUnique: jest.fn(() => Promise.resolve({ ...mockBatch, status: 'COMPLETED', outputLotId: 'output-lot-1', yieldPercent: 86 })),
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
            const result = await service.completeBatch('batch1', {
                roastedOutputKg: 86,
                warehouseId: 'wh1',
            });
            expect(greenLotUpdated).toBe(true);
            expect(roastedLotCreated).toBe(true);
            expect(ledgerEntriesCreated).toBe(2);
            expect(result.yieldPercent).toBe(86);
            expect(result.outputLot.lotNo).toBe('LOT-2026-0051');
            expect(result.isAbnormalLoss).toBe(false);
        });
        it('should handle multi-lot roasting with FIFO deduction', async () => {
            const mockBatch = {
                id: 'batch1',
                batchNo: 'RB-2026-001',
                greenInputKg: 150,
                roastLevel: 'DARK',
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
                                totalWeightKg: 200,
                                availableWeightKg: 0,
                                reservedWeightKg: 100,
                                grade: 'GRADE_1',
                                coffee_origins: { name: 'Colombian' },
                            },
                        },
                        {
                            sequence: 2,
                            quantityKg: 50,
                            inventory_lots: {
                                id: 'lot2',
                                lotNo: 'LOT-2026-0002',
                                totalWeightKg: 130,
                                availableWeightKg: 30,
                                reservedWeightKg: 50,
                                grade: 'GRADE_2',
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
            const deductionOrder = [];
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    inventoryLot: {
                        updateMany: jest.fn((params) => {
                            if (params.where.id === 'lot1') {
                                lot1Deducted = true;
                                deductionOrder.push('lot1');
                            }
                            else if (params.where.id === 'lot2') {
                                lot2Deducted = true;
                                deductionOrder.push('lot2');
                            }
                            return Promise.resolve({ count: 1 });
                        }),
                        findUnique: jest.fn((params) => {
                            if (params.select?.totalWeightKg) {
                                if (params.where.id === 'lot1') {
                                    return Promise.resolve({ totalWeightKg: 100 });
                                }
                                else if (params.where.id === 'lot2') {
                                    return Promise.resolve({ totalWeightKg: 80 });
                                }
                            }
                            return Promise.resolve({});
                        }),
                        count: jest.fn().mockResolvedValue(100),
                        create: jest.fn((data) => {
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
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        update: jest.fn(() => Promise.resolve({ ...mockBatch, status: 'COMPLETED' })),
                        findUnique: jest.fn(() => Promise.resolve({ ...mockBatch, status: 'COMPLETED' })),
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
            const result = await service.completeBatch('batch1', {
                roastedOutputKg: 123,
                warehouseId: 'wh1',
            });
            expect(lot1Deducted).toBe(true);
            expect(lot2Deducted).toBe(true);
            expect(deductionOrder).toEqual(['lot1', 'lot2']);
            expect(result.deductionDetails).toHaveLength(2);
            expect(result.deductionDetails[0].lotNo).toBe('LOT-2026-0001');
            expect(result.deductionDetails[1].lotNo).toBe('LOT-2026-0002');
        });
        it('should detect abnormal loss and notify managers', async () => {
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
                                totalWeightKg: 200,
                                availableWeightKg: 100,
                                reservedWeightKg: 100,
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
                minYieldPct: 85,
            });
            let notificationSent = false;
            const mockManagers = [
                { id: 'mgr1' },
                { id: 'mgr2' },
            ];
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    inventoryLot: {
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn((params) => {
                            if (params.select?.totalWeightKg) {
                                return Promise.resolve({ totalWeightKg: 100 });
                            }
                            return Promise.resolve({});
                        }),
                        count: jest.fn().mockResolvedValue(50),
                        create: jest.fn(() => Promise.resolve({
                            id: 'output-lot-1',
                            lotNo: 'LOT-2026-0051',
                        })),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    roastingBatch: {
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        update: jest.fn(() => Promise.resolve({
                            ...mockBatch,
                            status: 'COMPLETED',
                            yieldPercent: 80,
                        })),
                        findUnique: jest.fn(() => Promise.resolve({ ...mockBatch, status: 'COMPLETED' })),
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
                            expect(data.data.message).toContain('80.00%');
                            expect(data.data.message).toContain('85%');
                            return Promise.resolve({});
                        }),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            const result = await service.completeBatch('batch1', {
                roastedOutputKg: 80,
                warehouseId: 'wh1',
            });
            expect(result.isAbnormalLoss).toBe(true);
            expect(result.expectedYield).toBe(88);
            expect(result.message).toContain('abnormal loss');
            expect(notificationSent).toBe(true);
        });
        it('should REJECT when insufficient green coffee available', async () => {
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
                                totalWeightKg: 160,
                                availableWeightKg: 60,
                                reservedWeightKg: 100,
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
                        updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
                        findUnique: jest.fn((params) => {
                            if (params.select?.totalWeightKg) {
                                return Promise.resolve({ totalWeightKg: 60 });
                            }
                            return Promise.resolve({});
                        }),
                        count: jest.fn(),
                        create: jest.fn(),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    roastingBatch: {
                        update: jest.fn(),
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn(() => Promise.resolve(mockBatch)),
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
            await expect(service.completeBatch('batch1', {
                roastedOutputKg: 86,
                warehouseId: 'wh1',
            })).rejects.toThrow();
        });
        it('[PHASE 2] should consume physical and reserved inventory correctly', async () => {
            const mockBatch = {
                id: 'batch1',
                batchNo: 'RB-2026-001',
                greenInputKg: 200,
                roastLevel: 'MEDIUM',
                roastingJobId: 'job1',
                status: 'IN_PROGRESS',
                roasting_jobs: {
                    id: 'job1',
                    originId: 'origin1',
                    roasting_job_lots: [
                        {
                            sequence: 1,
                            quantityKg: 200,
                            inventory_lots: {
                                id: 'lot1',
                                lotNo: 'LOT-2026-0001',
                                totalWeightKg: 500,
                                availableWeightKg: 300,
                                reservedWeightKg: 200,
                                grade: 'PREMIUM',
                                coffee_origins: { name: 'Ethiopian' },
                            },
                        },
                    ],
                    coffee_origins: { name: 'Ethiopian' },
                },
            };
            mockPrismaService.roastingBatch.findUnique.mockResolvedValue(mockBatch);
            mockPrismaService.roastYieldStandard.findUnique.mockResolvedValue({
                roastLevel: 'MEDIUM',
                expectedYieldPct: 86,
                minYieldPct: 83,
            });
            mockPrismaService.inventoryLot.count.mockResolvedValue(100);
            let inventoryUpdateVerified = false;
            let ledgerBalanceVerified = false;
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    inventoryLot: {
                        updateMany: jest.fn((params) => {
                            inventoryUpdateVerified =
                                params.data.totalWeightKg?.decrement === 200 &&
                                    params.data.reservedWeightKg?.decrement === 200 &&
                                    params.data.availableWeightKg === undefined &&
                                    params.where.totalWeightKg?.gte === 200 &&
                                    params.where.reservedWeightKg?.gte === 200;
                            return Promise.resolve({ count: 1 });
                        }),
                        findUnique: jest.fn((params) => {
                            if (params.select?.totalWeightKg) {
                                return Promise.resolve({ totalWeightKg: 300 });
                            }
                            return Promise.resolve({});
                        }),
                        count: jest.fn().mockResolvedValue(100),
                        create: jest.fn(() => Promise.resolve({
                            id: 'output-1',
                            lotNo: 'LOT-2026-0101',
                        })),
                    },
                    inventoryLedger: {
                        create: jest.fn((params) => {
                            if (params.data.type === 'OUT') {
                                ledgerBalanceVerified = params.data.balanceAfter === 300;
                            }
                            return Promise.resolve({});
                        }),
                    },
                    roastingBatch: {
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        update: jest.fn(() => Promise.resolve({ ...mockBatch, status: 'COMPLETED' })),
                        findUnique: jest.fn(() => Promise.resolve({ ...mockBatch, status: 'COMPLETED' })),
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
            const result = await service.completeBatch('batch1', {
                roastedOutputKg: 172,
                warehouseId: 'wh1',
            });
            expect(inventoryUpdateVerified).toBe(true);
            expect(ledgerBalanceVerified).toBe(true);
            expect(result.success).toBe(true);
        });
    });
    describe('assignLotsToJob() - Multi-Lot Same-Origin', () => {
        it('should assign multiple lots and RESERVE green inventory', async () => {
            const mockJob = {
                id: 'job1',
                originId: 'origin1',
                status: 'SCHEDULED',
                coffee_origins: { name: 'Ethiopian' },
                inventory_lots: [],
            };
            const mockLots = [
                {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0001',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 100,
                    reservedWeightKg: 0,
                    coffee_origins: { name: 'Ethiopian' },
                },
                {
                    id: 'lot2',
                    lotNo: 'LOT-2026-0002',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 80,
                    reservedWeightKg: 0,
                    coffee_origins: { name: 'Ethiopian' },
                },
            ];
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);
            let assignmentsCreated = 0;
            const sequences = [];
            const reservations = [];
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    roastingJobLot: {
                        findMany: jest.fn(() => Promise.resolve([])),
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
                    inventoryLot: {
                        updateMany: jest.fn((params) => {
                            if (params.where?.id && params.where?.availableWeightKg?.gte) {
                                const decrement = params.data.availableWeightKg?.decrement || 0;
                                const increment = params.data.reservedWeightKg?.increment || 0;
                                reservations.push({
                                    lotId: params.where.id,
                                    available: decrement,
                                    reserved: increment,
                                });
                            }
                            return Promise.resolve({ count: 1 });
                        }),
                        findUnique: jest.fn(() => Promise.resolve({})),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            const result = await service.assignLotsToJob('job1', [
                { lotId: 'lot1', quantityKg: 60 },
                { lotId: 'lot2', quantityKg: 50 },
            ]);
            expect(assignmentsCreated).toBe(2);
            expect(sequences).toEqual([1, 2]);
            expect(result.success).toBe(true);
            expect(result.totalQuantity).toBe(110);
            expect(reservations).toHaveLength(2);
            expect(reservations[0]).toEqual({ lotId: 'lot1', available: 60, reserved: 60 });
            expect(reservations[1]).toEqual({ lotId: 'lot2', available: 50, reserved: 50 });
        });
        it('should release old reservations when reassigning lots', async () => {
            const mockJob = {
                id: 'job1',
                originId: 'origin1',
                status: 'SCHEDULED',
                coffee_origins: { name: 'Ethiopian' },
                inventory_lots: [],
            };
            const mockExistingAssignments = [
                { inventoryLotId: 'old-lot1', quantityKg: 50 },
                { inventoryLotId: 'old-lot2', quantityKg: 30 },
            ];
            const mockLots = [
                {
                    id: 'new-lot1',
                    lotNo: 'LOT-2026-0003',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 100,
                    coffee_origins: { name: 'Ethiopian' },
                },
            ];
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);
            const releases = [];
            const reserves = [];
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    roastingJobLot: {
                        findMany: jest.fn(() => Promise.resolve(mockExistingAssignments)),
                        deleteMany: jest.fn(() => Promise.resolve({})),
                        create: jest.fn((data) => {
                            const lot = mockLots.find(l => l.id === data.data.inventoryLotId);
                            return Promise.resolve({
                                ...data.data,
                                inventory_lots: lot,
                            });
                        }),
                    },
                    inventoryLot: {
                        update: jest.fn((params) => {
                            const availableChange = params.data.availableWeightKg;
                            const reservedChange = params.data.reservedWeightKg;
                            if (availableChange?.increment && reservedChange?.decrement) {
                                releases.push({
                                    lotId: params.where.id,
                                    available: availableChange.increment,
                                    reserved: reservedChange.decrement,
                                });
                            }
                            return Promise.resolve({});
                        }),
                        updateMany: jest.fn((params) => {
                            if (params.where?.availableWeightKg?.gte && params.data.availableWeightKg?.decrement) {
                                reserves.push({
                                    lotId: params.where.id,
                                    available: params.data.availableWeightKg.decrement,
                                    reserved: params.data.reservedWeightKg.increment,
                                });
                            }
                            return Promise.resolve({ count: 1 });
                        }),
                        findUnique: jest.fn(() => Promise.resolve({})),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            const result = await service.assignLotsToJob('job1', [
                { lotId: 'new-lot1', quantityKg: 100 },
            ]);
            expect(releases).toHaveLength(2);
            expect(releases[0]).toEqual({ lotId: 'old-lot1', available: 50, reserved: 50 });
            expect(releases[1]).toEqual({ lotId: 'old-lot2', available: 30, reserved: 30 });
            expect(reserves).toHaveLength(1);
            expect(reserves[0]).toEqual({ lotId: 'new-lot1', available: 100, reserved: 100 });
            expect(result.success).toBe(true);
        });
        it('should assign multiple lots to roasting job with FIFO sequence', async () => {
            const mockJob = {
                id: 'job1',
                originId: 'origin1',
                status: 'SCHEDULED',
                coffee_origins: { name: 'Ethiopian' },
                inventory_lots: [],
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
            const sequences = [];
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    roastingJobLot: {
                        findMany: jest.fn(() => Promise.resolve([])),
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
                    inventoryLot: {
                        update: jest.fn(() => Promise.resolve({})),
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn(() => Promise.resolve({})),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            const result = await service.assignLotsToJob('job1', [
                { lotId: 'lot1', quantityKg: 60 },
                { lotId: 'lot2', quantityKg: 50 },
            ]);
            expect(assignmentsCreated).toBe(2);
            expect(sequences).toEqual([1, 2]);
            expect(result.success).toBe(true);
            expect(result.totalQuantity).toBe(110);
            expect(result.assignedLots).toHaveLength(2);
        });
        it('should REJECT assigning lots from different origin', async () => {
            const mockJob = {
                id: 'job1',
                originId: 'origin1',
                status: 'SCHEDULED',
                coffee_origins: { name: 'Ethiopian' },
                inventory_lots: [],
            };
            const mockLots = [
                {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0001',
                    type: 'GREEN',
                    originId: 'origin1',
                    coffee_origins: { name: 'Ethiopian' },
                },
                {
                    id: 'lot2',
                    lotNo: 'LOT-2026-0002',
                    type: 'GREEN',
                    originId: 'origin2',
                    coffee_origins: { name: 'Colombian' },
                },
            ];
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);
            await expect(service.assignLotsToJob('job1', [
                { lotId: 'lot1', quantityKg: 50 },
                { lotId: 'lot2', quantityKg: 50 },
            ])).rejects.toThrow('All lots must be from origin: Ethiopian');
        });
        it('should REJECT assigning non-GREEN coffee lots', async () => {
            const mockJob = {
                id: 'job1',
                originId: 'origin1',
                status: 'SCHEDULED',
                coffee_origins: { name: 'Ethiopian' },
                inventory_lots: [],
            };
            const mockLots = [
                {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0001',
                    type: 'ROASTED',
                    originId: 'origin1',
                    coffee_origins: { name: 'Ethiopian' },
                },
            ];
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);
            await expect(service.assignLotsToJob('job1', [{ lotId: 'lot1', quantityKg: 50 }])).rejects.toThrow('Cannot use non-green coffee lots');
        });
        it('should REJECT when quantity exceeds available inventory', async () => {
            const mockJob = {
                id: 'job1',
                originId: 'origin1',
                status: 'SCHEDULED',
                coffee_origins: { name: 'Ethiopian' },
                inventory_lots: [],
            };
            const mockLots = [
                {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0001',
                    type: 'GREEN',
                    originId: 'origin1',
                    availableWeightKg: 50,
                    reservedWeightKg: 10,
                    totalWeightKg: 60,
                    coffee_origins: { name: 'Ethiopian' },
                },
            ];
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            mockPrismaService.inventoryLot.findMany.mockResolvedValue(mockLots);
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    roastingJobLot: {
                        findMany: jest.fn(() => Promise.resolve([])),
                        deleteMany: jest.fn(() => Promise.resolve({})),
                        create: jest.fn(),
                    },
                    inventoryLot: {
                        updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
                        findUnique: jest.fn(() => Promise.resolve({
                            lotNo: 'LOT-2026-0001',
                            availableWeightKg: 50,
                            reservedWeightKg: 10,
                            totalWeightKg: 60,
                        })),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            await expect(service.assignLotsToJob('job1', [
                { lotId: 'lot1', quantityKg: 100 },
            ])).rejects.toThrow('Insufficient available inventory');
            await expect(service.assignLotsToJob('job1', [
                { lotId: 'lot1', quantityKg: 100 },
            ])).rejects.toThrow('Available: 50 kg');
        });
    });
    describe('cancelRoastingJob() - Reservation Release', () => {
        it('should cancel job and release all reserved green inventory', async () => {
            const mockJob = {
                id: 'job1',
                jobNo: 'RJ-2026-001',
                status: 'SCHEDULED',
                roasting_job_lots: [
                    {
                        inventoryLotId: 'lot1',
                        quantityKg: 60,
                        inventory_lots: { lotNo: 'LOT-2026-0001' },
                    },
                    {
                        inventoryLotId: 'lot2',
                        quantityKg: 40,
                        inventory_lots: { lotNo: 'LOT-2026-0002' },
                    },
                ],
                roasting_batches: [],
            };
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            const releases = [];
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    roastingJob: {
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn(() => Promise.resolve({
                            id: 'job1',
                            jobNo: 'RJ-2026-001',
                            status: 'CANCELLED',
                            coffee_origins: { name: 'Ethiopian' },
                        })),
                    },
                    inventoryLot: {
                        update: jest.fn((params) => {
                            releases.push({
                                lotId: params.where.id,
                                available: params.data.availableWeightKg?.increment ?? params.data.availableWeightKg,
                                reserved: params.data.reservedWeightKg?.decrement ?? params.data.reservedWeightKg,
                            });
                            return Promise.resolve({});
                        }),
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn((params) => {
                            const qty = params.where.id === 'lot1' ? 60 : 40;
                            return Promise.resolve({
                                id: params.where.id,
                                lotNo: params.where.id.toUpperCase(),
                                totalWeightKg: qty,
                                availableWeightKg: 0,
                                reservedWeightKg: qty,
                            });
                        }),
                    },
                    roastingJobLot: {
                        deleteMany: jest.fn(() => Promise.resolve({})),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    auditLog: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            const result = await service.cancelRoastingJob('job1');
            expect(releases).toHaveLength(2);
            expect(releases[0]).toEqual({ lotId: 'lot1', available: 60, reserved: 0 });
            expect(releases[1]).toEqual({ lotId: 'lot2', available: 40, reserved: 0 });
            expect(result.success).toBe(true);
            expect(result.releasedQuantityKg).toBe(100);
            expect(result.job.status).toBe('CANCELLED');
        });
        it('should REJECT cancelling completed job', async () => {
            const mockJob = {
                id: 'job1',
                status: 'COMPLETED',
                roasting_job_lots: [],
                roasting_batches: [],
            };
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            await expect(service.cancelRoastingJob('job1')).rejects.toThrow('Cannot cancel a completed roasting job.');
        });
        it('should REJECT cancelling job with active batches', async () => {
            const mockJob = {
                id: 'job1',
                status: 'IN_PROGRESS',
                roasting_job_lots: [],
                roasting_batches: [{ id: 'batch1', status: 'IN_PROGRESS' }],
            };
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            await expect(service.cancelRoastingJob('job1')).rejects.toThrow('Cannot cancel a roasting job after a roasting batch has started or completed.');
        });
        it('[PHASE 3] should REJECT duplicate cancellation attempts', async () => {
            const mockJob = {
                id: 'job1',
                jobNo: 'RJ-2026-001',
                status: 'SCHEDULED',
                roasting_job_lots: [
                    {
                        inventoryLotId: 'lot1',
                        quantityKg: 60,
                        inventory_lots: { lotNo: 'LOT-2026-0001' },
                    },
                ],
                roasting_batches: [],
            };
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    roastingJob: {
                        updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
                        findUnique: jest.fn(() => Promise.resolve({
                            status: 'CANCELLED',
                            jobNo: 'RJ-2026-001',
                        })),
                    },
                    inventoryLot: {
                        update: jest.fn(),
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn(() => Promise.resolve({})),
                    },
                    roastingJobLot: {
                        deleteMany: jest.fn(() => Promise.resolve({})),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    auditLog: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            await expect(service.cancelRoastingJob('job1')).rejects.toThrow('has already been cancelled');
        });
        it('should handle cancellation with no assignments', async () => {
            const mockJob = {
                id: 'job1',
                jobNo: 'RJ-2026-001',
                status: 'SCHEDULED',
                roasting_job_lots: [],
                roasting_batches: [],
            };
            mockPrismaService.roastingJob.findUnique.mockResolvedValue(mockJob);
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    roastingJob: {
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn(() => Promise.resolve({
                            id: 'job1',
                            jobNo: 'RJ-2026-001',
                            status: 'CANCELLED',
                            coffee_origins: { name: 'Ethiopian' },
                        })),
                    },
                    inventoryLot: {
                        update: jest.fn(),
                        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
                        findUnique: jest.fn(() => Promise.resolve({})),
                    },
                    roastingJobLot: {
                        deleteMany: jest.fn(() => Promise.resolve({})),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    auditLog: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            const result = await service.cancelRoastingJob('job1');
            expect(result.success).toBe(true);
            expect(result.releasedQuantityKg).toBe(0);
        });
    });
});
//# sourceMappingURL=roasting.service.spec.js.map