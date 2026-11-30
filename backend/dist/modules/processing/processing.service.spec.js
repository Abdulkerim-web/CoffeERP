"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const processing_service_1 = require("./processing.service");
const prisma_service_1 = require("../../prisma/prisma.service");
describe('ProcessingService - Inventory Integration', () => {
    let service;
    let prisma;
    const mockPrismaService = {
        processingBatch: {
            findUnique: jest.fn(),
            update: jest.fn(),
            count: jest.fn(),
            create: jest.fn(),
            findMany: jest.fn(),
        },
        inventoryLot: {
            count: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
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
        const module = await testing_1.Test.createTestingModule({
            providers: [
                processing_service_1.ProcessingService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(processing_service_1.ProcessingService);
        prisma = module.get(prisma_service_1.PrismaService);
    });
    afterEach(() => {
        jest.clearAllMocks();
    });
    describe('complete() - Inventory Integration', () => {
        it('should REJECT completion when batch not found', async () => {
            mockPrismaService.processingBatch.findUnique.mockResolvedValue(null);
            await expect(service.complete('batch1', { outputWeightKg: 96, warehouseId: 'wh1' })).rejects.toThrow(common_1.NotFoundException);
        });
        it('should REJECT completion when already completed', async () => {
            mockPrismaService.processingBatch.findUnique.mockResolvedValue({
                id: 'batch1',
                batchNo: 'PB-2026-001',
                inputWeightKg: 100,
                method: 'WET',
                status: 'COMPLETED',
                inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0001',
                },
            });
            await expect(service.complete('batch1', { outputWeightKg: 96, warehouseId: 'wh1' })).rejects.toThrow('Batch already completed');
        });
        it('should deduct roasted inventory and create processed lot', async () => {
            const mockBatch = {
                id: 'batch1',
                batchNo: 'PB-2026-001',
                inputWeightKg: 100,
                method: 'WET',
                status: 'IN_PROGRESS',
                inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0050',
                    availableWeightKg: 150,
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    grade: 'PREMIUM',
                    coffee_origins: { name: 'Ethiopian Yirgacheffe' },
                },
            };
            mockPrismaService.processingBatch.findUnique.mockResolvedValue(mockBatch);
            mockPrismaService.inventoryLot.count.mockResolvedValue(100);
            let roastedLotUpdated = false;
            let processedLotCreated = false;
            let ledgerEntriesCreated = 0;
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    inventoryLot: {
                        update: jest.fn((data) => {
                            roastedLotUpdated = true;
                            expect(data.data.availableWeightKg).toBe(50);
                            return Promise.resolve({});
                        }),
                        count: jest.fn().mockResolvedValue(100),
                        create: jest.fn((data) => {
                            processedLotCreated = true;
                            expect(data.data.type).toBe('PROCESSED');
                            expect(data.data.totalWeightKg).toBe(96);
                            expect(data.data.roastLevel).toBe('MEDIUM');
                            expect(data.data.grade).toBe('PREMIUM');
                            return Promise.resolve({
                                id: 'output-lot-1',
                                lotNo: 'LOT-2026-0101',
                            });
                        }),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => {
                            ledgerEntriesCreated++;
                            return Promise.resolve({});
                        }),
                    },
                    processingBatch: {
                        update: jest.fn(() => Promise.resolve({
                            ...mockBatch,
                            status: 'COMPLETED',
                            outputWeightKg: 96,
                            yieldPercent: 96,
                        })),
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
            const result = await service.complete('batch1', {
                outputWeightKg: 96,
                warehouseId: 'wh1',
                finalMoisture: 11.0,
            });
            expect(roastedLotUpdated).toBe(true);
            expect(processedLotCreated).toBe(true);
            expect(ledgerEntriesCreated).toBe(2);
            expect(result.yieldPercent).toBe(96);
            expect(result.outputLot.lotNo).toBe('LOT-2026-0101');
            expect(result.outputLot.type).toBe('PROCESSED');
            expect(result.isAbnormalLoss).toBe(false);
        });
        it('should preserve roast level and grade from input lot', async () => {
            const mockBatch = {
                id: 'batch1',
                batchNo: 'PB-2026-001',
                inputWeightKg: 50,
                method: 'DRY',
                status: 'IN_PROGRESS',
                inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0030',
                    availableWeightKg: 80,
                    originId: 'origin1',
                    roastLevel: 'DARK',
                    grade: 'SPECIALTY',
                    coffee_origins: { name: 'Colombian' },
                },
            };
            mockPrismaService.processingBatch.findUnique.mockResolvedValue(mockBatch);
            mockPrismaService.inventoryLot.count.mockResolvedValue(50);
            let capturedOutputData;
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    inventoryLot: {
                        update: jest.fn(() => Promise.resolve({})),
                        count: jest.fn().mockResolvedValue(50),
                        create: jest.fn((data) => {
                            capturedOutputData = data.data;
                            return Promise.resolve({
                                id: 'output-lot-1',
                                lotNo: 'LOT-2026-0051',
                            });
                        }),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    processingBatch: {
                        update: jest.fn(() => Promise.resolve({
                            ...mockBatch,
                            status: 'COMPLETED',
                        })),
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
            await service.complete('batch1', {
                outputWeightKg: 48,
                warehouseId: 'wh1',
            });
            expect(capturedOutputData.roastLevel).toBe('DARK');
            expect(capturedOutputData.grade).toBe('SPECIALTY');
            expect(capturedOutputData.type).toBe('PROCESSED');
            expect(capturedOutputData.notes).toContain('PB-2026-001');
            expect(capturedOutputData.notes).toContain('DRY');
        });
        it('should detect abnormal loss and notify managers', async () => {
            const mockBatch = {
                id: 'batch1',
                batchNo: 'PB-2026-001',
                inputWeightKg: 100,
                method: 'WET',
                status: 'IN_PROGRESS',
                inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0001',
                    availableWeightKg: 150,
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    grade: 'PREMIUM',
                    coffee_origins: { name: 'Ethiopian' },
                },
            };
            mockPrismaService.processingBatch.findUnique.mockResolvedValue(mockBatch);
            mockPrismaService.inventoryLot.count.mockResolvedValue(50);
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
                        create: jest.fn(() => Promise.resolve({
                            id: 'output-lot-1',
                            lotNo: 'LOT-2026-0051',
                        })),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    processingBatch: {
                        update: jest.fn(() => Promise.resolve({
                            ...mockBatch,
                            status: 'COMPLETED',
                            yieldPercent: 90,
                        })),
                    },
                    user: {
                        findMany: jest.fn(() => Promise.resolve(mockManagers)),
                    },
                    notification: {
                        create: jest.fn((data) => {
                            notificationSent = true;
                            expect(data.data.type).toBe('STOCK_ALERT');
                            expect(data.data.title).toContain('Abnormal Processing Loss');
                            expect(data.data.message).toContain('90.00%');
                            expect(data.data.message).toContain('93%');
                            expect(data.data.message).toContain('WET');
                            return Promise.resolve({});
                        }),
                    },
                });
            });
            mockPrismaService.$transaction.mockImplementation(mockTransaction);
            const result = await service.complete('batch1', {
                outputWeightKg: 90,
                warehouseId: 'wh1',
            });
            expect(result.isAbnormalLoss).toBe(true);
            expect(result.expectedYield).toBe(96);
            expect(result.message).toContain('abnormal loss');
            expect(notificationSent).toBe(true);
        });
        it('should REJECT when insufficient roasted inventory available', async () => {
            const mockBatch = {
                id: 'batch1',
                batchNo: 'PB-2026-001',
                inputWeightKg: 100,
                method: 'WET',
                status: 'IN_PROGRESS',
                inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                    id: 'lot1',
                    lotNo: 'LOT-2026-0001',
                    availableWeightKg: 60,
                    originId: 'origin1',
                    roastLevel: 'MEDIUM',
                    grade: 'PREMIUM',
                    coffee_origins: { name: 'Colombian' },
                },
            };
            mockPrismaService.processingBatch.findUnique.mockResolvedValue(mockBatch);
            const mockTransaction = jest.fn((callback) => {
                return callback({
                    inventoryLot: {
                        update: jest.fn(),
                        count: jest.fn(),
                        create: jest.fn(),
                    },
                    inventoryLedger: {
                        create: jest.fn(() => Promise.resolve({})),
                    },
                    processingBatch: {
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
            await expect(service.complete('batch1', {
                outputWeightKg: 96,
                warehouseId: 'wh1',
            })).rejects.toThrow('Insufficient inventory');
            await expect(service.complete('batch1', {
                outputWeightKg: 96,
                warehouseId: 'wh1',
            })).rejects.toThrow('Available: 60');
        });
        it('should handle different processing methods (WET, DRY, HONEY)', async () => {
            const methods = ['WET', 'DRY', 'HONEY'];
            for (const method of methods) {
                const mockBatch = {
                    id: `batch-${method}`,
                    batchNo: `PB-2026-${method}`,
                    inputWeightKg: 100,
                    method: method,
                    status: 'IN_PROGRESS',
                    inventory_lots_processing_batches_inventoryLotIdToinventory_lots: {
                        id: 'lot1',
                        lotNo: 'LOT-2026-0001',
                        availableWeightKg: 200,
                        originId: 'origin1',
                        roastLevel: 'MEDIUM',
                        grade: 'PREMIUM',
                        coffee_origins: { name: 'Ethiopian' },
                    },
                };
                mockPrismaService.processingBatch.findUnique.mockResolvedValue(mockBatch);
                mockPrismaService.inventoryLot.count.mockResolvedValue(100);
                let ledgerNotes = [];
                const mockTransaction = jest.fn((callback) => {
                    return callback({
                        inventoryLot: {
                            update: jest.fn(() => Promise.resolve({})),
                            count: jest.fn().mockResolvedValue(100),
                            create: jest.fn((data) => {
                                expect(data.data.notes).toContain(method);
                                return Promise.resolve({
                                    id: 'output-lot',
                                    lotNo: 'LOT-2026-0101',
                                });
                            }),
                        },
                        inventoryLedger: {
                            create: jest.fn((data) => {
                                ledgerNotes.push(data.data.notes);
                                return Promise.resolve({});
                            }),
                        },
                        processingBatch: {
                            update: jest.fn(() => Promise.resolve({
                                ...mockBatch,
                                status: 'COMPLETED',
                            })),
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
                await service.complete(`batch-${method}`, {
                    outputWeightKg: 96,
                    warehouseId: 'wh1',
                });
                expect(ledgerNotes.some(note => note.includes(method))).toBe(true);
                jest.clearAllMocks();
                ledgerNotes = [];
            }
        });
    });
});
//# sourceMappingURL=processing.service.spec.js.map