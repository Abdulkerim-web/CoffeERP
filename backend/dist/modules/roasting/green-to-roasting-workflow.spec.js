"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const roasting_service_1 = require("./roasting.service");
const prisma_service_1 = require("../../prisma/prisma.service");
describe('Flavor ERP — Green Coffee to Roasting Workflow', () => {
    let service;
    let dbLots = [];
    let dbJobs = [];
    let dbJobLots = [];
    let dbBatches = [];
    let dbLedgers = [];
    const mockOriginYirg = {
        id: 'origin-yirg-01',
        name: 'Yirgacheffe Grade 1 Washed',
        region: 'Gedeo, Yirgacheffe',
        code: 'YIRG-01',
    };
    const mockOriginSidama = {
        id: 'origin-sidama-01',
        name: 'Sidama Grade 2 Natural',
        region: 'Sidama',
        code: 'SID-02',
    };
    const mockWhGreen = {
        id: 'wh-green-01',
        name: 'Green Coffee Warehouse',
        code: 'WH-GREEN',
        type: 'GREEN_COFFEE',
    };
    const mockWhRoasted = {
        id: 'wh-roasted-01',
        name: 'Roasted Coffee Store',
        code: 'WH-ROASTED',
        type: 'ROASTED_COFFEE',
    };
    const mockPrisma = {
        coffeeOrigin: {
            findUnique: jest.fn((args) => {
                if (args.where.id === mockOriginYirg.id)
                    return Promise.resolve(mockOriginYirg);
                if (args.where.id === mockOriginSidama.id)
                    return Promise.resolve(mockOriginSidama);
                return Promise.resolve(null);
            }),
        },
        warehouse: {
            findUnique: jest.fn((args) => {
                if (args.where.id === mockWhRoasted.id)
                    return Promise.resolve(mockWhRoasted);
                if (args.where.id === mockWhGreen.id)
                    return Promise.resolve(mockWhGreen);
                return Promise.resolve(null);
            }),
            findFirst: jest.fn((args) => {
                return Promise.resolve(mockWhRoasted);
            }),
            findMany: jest.fn().mockResolvedValue([mockWhGreen, mockWhRoasted]),
        },
        inventoryLot: {
            count: jest.fn(() => Promise.resolve(dbLots.length)),
            findMany: jest.fn((args) => {
                let results = [...dbLots];
                if (args?.where?.id?.in) {
                    results = results.filter((l) => args.where.id.in.includes(l.id));
                }
                if (args?.where?.originId) {
                    results = results.filter((l) => l.originId === args.where.originId);
                }
                if (args?.where?.type) {
                    results = results.filter((l) => l.type === args.where.type);
                }
                return Promise.resolve(results);
            }),
            findUnique: jest.fn((args) => {
                const lot = dbLots.find((l) => l.id === args.where.id);
                return Promise.resolve(lot ? { ...lot } : null);
            }),
            create: jest.fn((args) => {
                const newLot = {
                    id: `lot-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                    ...args.data,
                    coffee_origins: args.data.originId === mockOriginYirg.id ? mockOriginYirg : mockOriginSidama,
                    warehouses: args.data.warehouseId === mockWhRoasted.id ? mockWhRoasted : mockWhGreen,
                    receiving_records: null,
                };
                dbLots.push(newLot);
                return Promise.resolve(newLot);
            }),
            update: jest.fn((args) => {
                const idx = dbLots.findIndex((l) => l.id === args.where.id);
                if (idx >= 0) {
                    if (args.data.availableWeightKg?.increment) {
                        dbLots[idx].availableWeightKg += args.data.availableWeightKg.increment;
                    }
                    if (args.data.availableWeightKg?.decrement) {
                        dbLots[idx].availableWeightKg -= args.data.availableWeightKg.decrement;
                    }
                    if (args.data.reservedWeightKg?.increment) {
                        dbLots[idx].reservedWeightKg += args.data.reservedWeightKg.increment;
                    }
                    if (args.data.reservedWeightKg?.decrement) {
                        dbLots[idx].reservedWeightKg -= args.data.reservedWeightKg.decrement;
                    }
                    else if (typeof args.data.reservedWeightKg === 'number') {
                        dbLots[idx].reservedWeightKg = args.data.reservedWeightKg;
                    }
                    if (typeof args.data.availableWeightKg === 'number') {
                        dbLots[idx].availableWeightKg = args.data.availableWeightKg;
                    }
                    return Promise.resolve(dbLots[idx]);
                }
                return Promise.resolve(null);
            }),
            updateMany: jest.fn((args) => {
                const idx = dbLots.findIndex((l) => l.id === args.where.id);
                if (idx === -1)
                    return Promise.resolve({ count: 0 });
                const lot = dbLots[idx];
                if (args.where.availableWeightKg?.gte && lot.availableWeightKg < args.where.availableWeightKg.gte) {
                    return Promise.resolve({ count: 0 });
                }
                if (args.where.totalWeightKg?.gte && lot.totalWeightKg < args.where.totalWeightKg.gte) {
                    return Promise.resolve({ count: 0 });
                }
                if (args.where.reservedWeightKg?.gte && lot.reservedWeightKg < args.where.reservedWeightKg.gte) {
                    return Promise.resolve({ count: 0 });
                }
                if (args.data.availableWeightKg?.decrement)
                    lot.availableWeightKg -= args.data.availableWeightKg.decrement;
                if (args.data.availableWeightKg?.increment)
                    lot.availableWeightKg += args.data.availableWeightKg.increment;
                if (args.data.reservedWeightKg?.increment)
                    lot.reservedWeightKg += args.data.reservedWeightKg.increment;
                if (args.data.reservedWeightKg?.decrement)
                    lot.reservedWeightKg -= args.data.reservedWeightKg.decrement;
                if (args.data.totalWeightKg?.decrement)
                    lot.totalWeightKg -= args.data.totalWeightKg.decrement;
                return Promise.resolve({ count: 1 });
            }),
        },
        inventoryLedger: {
            create: jest.fn((args) => {
                const entry = { id: `ledger-${Date.now()}`, ...args.data, createdAt: new Date() };
                dbLedgers.push(entry);
                return Promise.resolve(entry);
            }),
        },
        roastingJob: {
            count: jest.fn(() => Promise.resolve(dbJobs.length)),
            create: jest.fn((args) => {
                const job = {
                    id: `job-${Date.now()}`,
                    ...args.data,
                    coffee_origins: mockOriginYirg,
                    machines: { id: 'm1', name: 'Giesen W30A', model: 'W30A' },
                    users: { id: 'u1', name: 'Abebe Roaster', email: 'roaster@coffeeerp.com' },
                    roasting_batches: [],
                    roasting_job_lots: [],
                };
                dbJobs.push(job);
                return Promise.resolve(job);
            }),
            findUnique: jest.fn((args) => {
                const job = dbJobs.find((j) => j.id === args.where.id);
                if (!job)
                    return Promise.resolve(null);
                const jobLots = dbJobLots.filter((jl) => jl.roastingJobId === job.id);
                const batches = dbBatches.filter((b) => b.roastingJobId === job.id);
                return Promise.resolve({
                    ...job,
                    roasting_job_lots: jobLots,
                    roasting_batches: batches,
                });
            }),
            update: jest.fn((args) => {
                const idx = dbJobs.findIndex((j) => j.id === args.where.id);
                if (idx >= 0) {
                    dbJobs[idx] = { ...dbJobs[idx], ...args.data };
                    return Promise.resolve(dbJobs[idx]);
                }
                return Promise.resolve(null);
            }),
            updateMany: jest.fn((args) => {
                const idx = dbJobs.findIndex((j) => j.id === args.where.id);
                if (idx >= 0) {
                    dbJobs[idx] = { ...dbJobs[idx], ...args.data };
                    return Promise.resolve({ count: 1 });
                }
                return Promise.resolve({ count: 0 });
            }),
        },
        roastingJobLot: {
            create: jest.fn((args) => {
                const lot = dbLots.find((l) => l.id === args.data.inventoryLotId);
                const jobLot = {
                    id: `jl-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                    ...args.data,
                    inventory_lots: lot,
                };
                dbJobLots.push(jobLot);
                return Promise.resolve(jobLot);
            }),
            findMany: jest.fn((args) => {
                const matches = dbJobLots.filter((jl) => jl.roastingJobId === args.where.roastingJobId);
                return Promise.resolve(matches);
            }),
            deleteMany: jest.fn((args) => {
                dbJobLots = dbJobLots.filter((jl) => jl.roastingJobId !== args.where.roastingJobId);
                return Promise.resolve({ count: 1 });
            }),
        },
        roastingBatch: {
            count: jest.fn(() => Promise.resolve(dbBatches.length)),
            findFirst: jest.fn(() => {
                const sorted = [...dbBatches].sort((a, b) => (b.batchNo || '').localeCompare(a.batchNo || ''));
                return Promise.resolve(sorted[0] ? { batchNo: sorted[0].batchNo } : null);
            }),
            create: jest.fn((args) => {
                const batch = {
                    id: `batch-${Date.now()}`,
                    ...args.data,
                    roasting_jobs: dbJobs.find((j) => j.id === args.data.roastingJobId),
                };
                dbBatches.push(batch);
                return Promise.resolve(batch);
            }),
            findUnique: jest.fn((args) => {
                const batch = dbBatches.find((b) => b.id === args.where.id);
                if (!batch)
                    return Promise.resolve(null);
                const job = dbJobs.find((j) => j.id === batch.roastingJobId);
                const jobLots = dbJobLots.filter((jl) => jl.roastingJobId === job?.id);
                const outputLot = batch.outputLotId ? dbLots.find((l) => l.id === batch.outputLotId) : null;
                return Promise.resolve({
                    ...batch,
                    output_lot: outputLot || null,
                    roasting_jobs: {
                        ...job,
                        roasting_job_lots: jobLots,
                        coffee_origins: mockOriginYirg,
                    },
                });
            }),
            update: jest.fn((args) => {
                const idx = dbBatches.findIndex((b) => b.id === args.where.id);
                if (idx >= 0) {
                    dbBatches[idx] = { ...dbBatches[idx], ...args.data };
                    return Promise.resolve(dbBatches[idx]);
                }
                return Promise.resolve(null);
            }),
            updateMany: jest.fn((args) => {
                const idx = dbBatches.findIndex((b) => b.id === args.where.id);
                if (idx >= 0 && dbBatches[idx].status !== 'COMPLETED') {
                    dbBatches[idx] = { ...dbBatches[idx], ...args.data };
                    return Promise.resolve({ count: 1 });
                }
                return Promise.resolve({ count: 0 });
            }),
        },
        roastYieldStandard: {
            findUnique: jest.fn().mockResolvedValue({
                roastLevel: 'MEDIUM',
                expectedYieldPct: 84.5,
                minYieldPct: 82.0,
            }),
        },
        auditLog: {
            create: jest.fn(() => Promise.resolve({})),
        },
        notification: {
            create: jest.fn().mockResolvedValue({}),
        },
        user: {
            findMany: jest.fn().mockResolvedValue([{ id: 'u-mgr' }]),
        },
        $transaction: jest.fn((callback) => callback(mockPrisma)),
    };
    beforeEach(async () => {
        dbLots = [];
        dbJobs = [];
        dbJobLots = [];
        dbBatches = [];
        dbLedgers = [];
        const module = await testing_1.Test.createTestingModule({
            providers: [
                roasting_service_1.RoastingService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrisma,
                },
            ],
        }).compile();
        service = module.get(roasting_service_1.RoastingService);
    });
    describe('Scenario 1 — Complete Green Coffee to Roasting Lifecycle', () => {
        it('should allocate accepted green lots, reserve stock, execute batch, deduct green, and produce roasted lot', async () => {
            const greenLot1 = {
                id: 'lot-green-yirg-01',
                lotNo: 'LOT-2026-0001',
                originId: mockOriginYirg.id,
                warehouseId: mockWhGreen.id,
                type: 'GREEN',
                grade: 'GRADE_1',
                totalWeightKg: 1000,
                availableWeightKg: 1000,
                reservedWeightKg: 0,
                isActive: true,
                coffee_origins: mockOriginYirg,
                receiving_records: { id: 'grn-01', status: 'ACCEPTED', grnNo: 'GRN-2026-001' },
            };
            const greenLot2 = {
                id: 'lot-green-yirg-02',
                lotNo: 'LOT-2026-0002',
                originId: mockOriginYirg.id,
                warehouseId: mockWhGreen.id,
                type: 'GREEN',
                grade: 'GRADE_1',
                totalWeightKg: 500,
                availableWeightKg: 500,
                reservedWeightKg: 0,
                isActive: true,
                coffee_origins: mockOriginYirg,
                receiving_records: { id: 'grn-02', status: 'ACCEPTED', grnNo: 'GRN-2026-002' },
            };
            dbLots.push(greenLot1, greenLot2);
            const job = await service.create({
                originId: mockOriginYirg.id,
                roastLevel: 'MEDIUM',
                targetWeightKg: 100,
                machineId: 'm1',
                notes: 'Single origin medium roast profile',
                lots: [
                    { lotId: greenLot1.id, quantityKg: 80 },
                    { lotId: greenLot2.id, quantityKg: 20 },
                ],
            }, 'roaster-user-01');
            expect(job).toBeDefined();
            expect(job.status).toBe('SCHEDULED');
            expect(greenLot1.availableWeightKg).toBe(920);
            expect(greenLot1.reservedWeightKg).toBe(80);
            expect(greenLot1.totalWeightKg).toBe(1000);
            expect(greenLot2.availableWeightKg).toBe(480);
            expect(greenLot2.reservedWeightKg).toBe(20);
            const batch = await service.startBatch(job.id, {
                greenInputKg: 100,
                roastLevel: 'MEDIUM',
                temperature: 205,
                durationMinutes: 14,
            });
            expect(batch.status).toBe('IN_PROGRESS');
            expect(batch.greenInputKg).toBe(100);
            const completionResult = await service.completeBatch(batch.id, {
                roastedOutputKg: 84.2,
                warehouseId: mockWhRoasted.id,
                durationMinutes: 14,
                temperature: 218,
                notes: 'First crack at 9:30, dropped at 13:45, optimal color',
            });
            expect(completionResult.success).toBe(true);
            expect(completionResult.roastLossKg).toBe(15.8);
            expect(completionResult.yieldPercent).toBe(84.2);
            expect(completionResult.lossPercent).toBe(15.8);
            expect(greenLot1.totalWeightKg).toBe(920);
            expect(greenLot1.reservedWeightKg).toBe(0);
            expect(greenLot1.availableWeightKg).toBe(920);
            expect(greenLot2.totalWeightKg).toBe(480);
            expect(greenLot2.reservedWeightKg).toBe(0);
            expect(greenLot2.availableWeightKg).toBe(480);
            const greenOutEntries = dbLedgers.filter((l) => l.type === 'OUT');
            expect(greenOutEntries).toHaveLength(2);
            expect(greenOutEntries[0].quantity).toBe(80);
            expect(greenOutEntries[0].lotId).toBe(greenLot1.id);
            expect(greenOutEntries[0].balanceAfter).toBe(920);
            expect(greenOutEntries[1].quantity).toBe(20);
            expect(greenOutEntries[1].lotId).toBe(greenLot2.id);
            expect(greenOutEntries[1].balanceAfter).toBe(480);
            const roastedLot = dbLots.find((l) => l.type === 'ROASTED');
            expect(roastedLot).toBeDefined();
            expect(roastedLot.type).toBe('ROASTED');
            expect(roastedLot.warehouseId).toBe(mockWhRoasted.id);
            expect(roastedLot.originId).toBe(mockOriginYirg.id);
            expect(roastedLot.roastLevel).toBe('MEDIUM');
            expect(roastedLot.totalWeightKg).toBe(84.2);
            expect(roastedLot.availableWeightKg).toBe(0);
            expect(roastedLot.custodyStatus).toBe('ROASTED_WITH_ROASTER');
            expect(roastedLot.reservedWeightKg).toBe(0);
            expect(roastedLot.notes).toContain('Yield: 84.2%');
            expect(roastedLot.notes).toContain('Loss: 15.8 kg');
            const roastedInEntry = dbLedgers.find((l) => l.type === 'IN');
            expect(roastedInEntry).toBeDefined();
            expect(roastedInEntry.quantity).toBe(84.2);
            expect(roastedInEntry.lotId).toBe(roastedLot.id);
            expect(roastedInEntry.balanceAfter).toBe(84.2);
            const completedBatch = dbBatches.find((b) => b.id === batch.id);
            expect(completedBatch.status).toBe('COMPLETED');
            expect(completedBatch.outputLotId).toBe(roastedLot.id);
            const completedJob = dbJobs.find((j) => j.id === job.id);
            expect(completedJob.status).toBe('COMPLETED');
        });
    });
    describe('Scenario 2 — Prevent Mixing Coffee Origins', () => {
        it('should REJECT job creation if lots from different origins are mixed', async () => {
            const yirgLot = {
                id: 'lot-yirg',
                lotNo: 'LOT-YIRG',
                originId: mockOriginYirg.id,
                type: 'GREEN',
                totalWeightKg: 500,
                availableWeightKg: 500,
                reservedWeightKg: 0,
                isActive: true,
                coffee_origins: mockOriginYirg,
            };
            const sidamaLot = {
                id: 'lot-sidama',
                lotNo: 'LOT-SIDAMA',
                originId: mockOriginSidama.id,
                type: 'GREEN',
                totalWeightKg: 500,
                availableWeightKg: 500,
                reservedWeightKg: 0,
                isActive: true,
                coffee_origins: mockOriginSidama,
            };
            dbLots.push(yirgLot, sidamaLot);
            await expect(service.create({
                originId: mockOriginYirg.id,
                roastLevel: 'MEDIUM',
                targetWeightKg: 100,
                lots: [
                    { lotId: yirgLot.id, quantityKg: 50 },
                    { lotId: sidamaLot.id, quantityKg: 50 },
                ],
            }, 'roaster-1')).rejects.toThrow('One roasting batch must not mix different coffee origins');
        });
    });
    describe('Scenario 3 — Prevent Allocation of Unaccepted / Quarantined Coffee', () => {
        it('should REJECT allocation of lots still in HOLDING or QUARANTINED', async () => {
            const holdingLot = {
                id: 'lot-holding',
                lotNo: 'LOT-HOLDING',
                originId: mockOriginYirg.id,
                type: 'GREEN',
                totalWeightKg: 500,
                availableWeightKg: 500,
                reservedWeightKg: 0,
                isActive: true,
                coffee_origins: mockOriginYirg,
                receiving_records: { id: 'grn-hold', status: 'HOLDING' },
            };
            dbLots.push(holdingLot);
            await expect(service.create({
                originId: mockOriginYirg.id,
                roastLevel: 'MEDIUM',
                targetWeightKg: 100,
                lots: [{ lotId: holdingLot.id, quantityKg: 100 }],
            }, 'roaster-1')).rejects.toThrow('Cannot allocate lots that have not completed Storekeeper final acceptance');
        });
    });
    describe('Scenario 4 — Prevent Allocation Beyond Available Stock', () => {
        it('should REJECT allocation when requested quantity exceeds available weight', async () => {
            const scarceLot = {
                id: 'lot-scarce',
                lotNo: 'LOT-SCARCE',
                originId: mockOriginYirg.id,
                type: 'GREEN',
                totalWeightKg: 100,
                availableWeightKg: 40,
                reservedWeightKg: 60,
                isActive: true,
                coffee_origins: mockOriginYirg,
            };
            dbLots.push(scarceLot);
            await expect(service.create({
                originId: mockOriginYirg.id,
                roastLevel: 'MEDIUM',
                targetWeightKg: 80,
                lots: [{ lotId: scarceLot.id, quantityKg: 80 }],
            }, 'roaster-1')).rejects.toThrow(common_1.BadRequestException);
        });
    });
    describe('Scenario 5 — Prevent Invalid Roasted Output', () => {
        it('should REJECT completion when roasted output exceeds green input weight', async () => {
            const batch = {
                id: 'batch-test',
                batchNo: 'RB-TEST-001',
                greenInputKg: 50,
                roastLevel: 'MEDIUM',
                status: 'IN_PROGRESS',
                roastingJobId: 'job-1',
                roasting_jobs: {
                    id: 'job-1',
                    originId: mockOriginYirg.id,
                    coffee_origins: mockOriginYirg,
                    roasting_job_lots: [],
                },
            };
            dbBatches.push(batch);
            await expect(service.completeBatch(batch.id, {
                roastedOutputKg: 60,
                warehouseId: mockWhRoasted.id,
            })).rejects.toThrow('cannot exceed green coffee input weight');
        });
    });
    describe('Scenario 6 — Prevent Duplicate Batch Completion', () => {
        it('should return existing completion result idempotently without duplicating inventory', async () => {
            const existingOutLot = {
                id: 'lot-out-existing',
                lotNo: 'LOT-2026-0099',
                originId: mockOriginYirg.id,
                type: 'ROASTED',
                roastLevel: 'MEDIUM',
                totalWeightKg: 42,
                availableWeightKg: 42,
                reservedWeightKg: 0,
            };
            dbLots.push(existingOutLot);
            const completedBatch = {
                id: 'batch-completed',
                batchNo: 'RB-COMPLETED-001',
                greenInputKg: 50,
                roastedOutputKg: 42,
                yieldPercent: 84,
                roastLevel: 'MEDIUM',
                status: 'COMPLETED',
                outputLotId: existingOutLot.id,
                roastingJobId: 'job-1',
                roasting_jobs: {
                    id: 'job-1',
                    originId: mockOriginYirg.id,
                    coffee_origins: mockOriginYirg,
                    roasting_job_lots: [],
                },
            };
            dbBatches.push(completedBatch);
            const lotsBefore = dbLots.length;
            const ledgersBefore = dbLedgers.length;
            const res = await service.completeBatch(completedBatch.id, {
                roastedOutputKg: 42,
                warehouseId: mockWhRoasted.id,
            });
            expect(res.success).toBe(true);
            expect(res.alreadyCompleted).toBe(true);
            expect(res.outputLot.lotNo).toBe('LOT-2026-0099');
            expect(dbLots.length).toBe(lotsBefore);
            expect(dbLedgers.length).toBe(ledgersBefore);
        });
        it('should REJECT completion of a COMPLETED batch with missing output lot', async () => {
            const brokenBatch = {
                id: 'batch-completed-no-lot',
                batchNo: 'RB-COMPLETED-BROKEN',
                greenInputKg: 50,
                roastLevel: 'MEDIUM',
                status: 'COMPLETED',
                outputLotId: null,
                roastingJobId: 'job-1',
                roasting_jobs: {
                    id: 'job-1',
                    originId: mockOriginYirg.id,
                    coffee_origins: mockOriginYirg,
                    roasting_job_lots: [],
                },
            };
            dbBatches.push(brokenBatch);
            await expect(service.completeBatch(brokenBatch.id, {
                roastedOutputKg: 42,
                warehouseId: mockWhRoasted.id,
            })).rejects.toThrow('has no linked roasted output lot');
        });
    });
    describe('Scenario 7 — Cancel Roasting Job Releases Reserved Green Coffee', () => {
        it('should atomically release reservations when a job is cancelled', async () => {
            const lot = {
                id: 'lot-reserve-test',
                lotNo: 'LOT-RES-01',
                originId: mockOriginYirg.id,
                type: 'GREEN',
                totalWeightKg: 500,
                availableWeightKg: 400,
                reservedWeightKg: 100,
                isActive: true,
                coffee_origins: mockOriginYirg,
            };
            const job = {
                id: 'job-cancel-test',
                jobNo: 'RJ-CANCEL-001',
                originId: mockOriginYirg.id,
                status: 'SCHEDULED',
                coffee_origins: mockOriginYirg,
                roasting_batches: [],
            };
            const jobLot = {
                id: 'jl-cancel-01',
                roastingJobId: job.id,
                inventoryLotId: lot.id,
                quantityKg: 100,
            };
            dbLots.push(lot);
            dbJobs.push(job);
            dbJobLots.push(jobLot);
            const cancelResult = await service.cancelRoastingJob(job.id);
            expect(cancelResult.success).toBe(true);
            expect(lot.reservedWeightKg).toBe(0);
            expect(lot.availableWeightKg).toBe(500);
            expect(cancelResult.job.status).toBe('CANCELLED');
            const updatedJob = dbJobs.find((j) => j.id === job.id);
            expect(updatedJob.status).toBe('CANCELLED');
        });
    });
});
//# sourceMappingURL=green-to-roasting-workflow.spec.js.map