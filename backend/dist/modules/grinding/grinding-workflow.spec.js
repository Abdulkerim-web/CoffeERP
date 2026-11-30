"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const grinding_service_1 = require("./grinding.service");
const dotenv = require("dotenv");
dotenv.config();
describe('Live Supabase Integration: Grinding Production Workflow', () => {
    let prisma;
    let service;
    let testOriginId;
    let otherOriginId;
    let testWarehouseRoastedId;
    let testWarehouseGroundId;
    let testMachineId;
    let testRoastedLot1Id;
    let testRoastedLot2Id;
    let createdJobId;
    let createdGroundLotId;
    beforeAll(async () => {
        prisma = new client_1.PrismaClient();
        service = new grinding_service_1.GrindingService(prisma);
        let origin1 = await prisma.coffeeOrigin.findFirst({ where: { code: 'YIRG-TEST' } });
        if (!origin1) {
            origin1 = await prisma.coffeeOrigin.create({
                data: {
                    code: 'YIRG-TEST',
                    name: 'Yirgacheffe Test Origin',
                    region: 'Gedeo, SNNPR',
                },
            });
        }
        testOriginId = origin1.id;
        let origin2 = await prisma.coffeeOrigin.findFirst({ where: { code: 'SIDA-TEST' } });
        if (!origin2) {
            origin2 = await prisma.coffeeOrigin.create({
                data: {
                    code: 'SIDA-TEST',
                    name: 'Sidama Test Origin',
                    region: 'Sidama Region',
                },
            });
        }
        otherOriginId = origin2.id;
        const whRoasted = await prisma.warehouse.findFirst({
            where: { OR: [{ code: 'WH-ROASTED' }, { type: 'ROASTED_COFFEE' }] },
        });
        testWarehouseRoastedId = whRoasted ? whRoasted.id : (await prisma.warehouse.findFirst()).id;
        const whGround = await prisma.warehouse.findFirst({
            where: { code: 'WH-GROUND' },
        });
        testWarehouseGroundId = whGround ? whGround.id : testWarehouseRoastedId;
        const grinder = await prisma.machine.findFirst({
            where: { OR: [{ type: 'GRINDER' }, { name: { contains: 'Grinder' } }] },
        });
        testMachineId = grinder ? grinder.id : '';
        const rand = Math.floor(Math.random() * 9000 + 1000);
        const lot1 = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-ROAST-A-${rand}`,
                originId: testOriginId,
                warehouseId: testWarehouseRoastedId,
                type: 'ROASTED',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 40,
                availableWeightKg: 40,
                reservedWeightKg: 0,
                isActive: true,
                notes: 'Live integration test roasted lot A',
            },
        });
        testRoastedLot1Id = lot1.id;
        const lot2 = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-ROAST-B-${rand}`,
                originId: testOriginId,
                warehouseId: testWarehouseRoastedId,
                type: 'ROASTED',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 30,
                availableWeightKg: 30,
                reservedWeightKg: 0,
                isActive: true,
                notes: 'Live integration test roasted lot B',
            },
        });
        testRoastedLot2Id = lot2.id;
    });
    afterAll(async () => {
        if (createdGroundLotId) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: createdGroundLotId } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: createdGroundLotId } }).catch(() => { });
        }
        if (createdJobId) {
            await prisma.grindingJobLot.deleteMany({ where: { grindingJobId: createdJobId } }).catch(() => { });
            await prisma.grindingJob.delete({ where: { id: createdJobId } }).catch(() => { });
        }
        if (testRoastedLot1Id) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: testRoastedLot1Id } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: testRoastedLot1Id } }).catch(() => { });
        }
        if (testRoastedLot2Id) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: testRoastedLot2Id } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: testRoastedLot2Id } }).catch(() => { });
        }
        await prisma.$disconnect();
    });
    it('1. should enforce single-origin and same-roast-level constraints against live DB', async () => {
        const mixedLot = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-MIX-${Math.floor(Math.random() * 9000 + 1000)}`,
                originId: otherOriginId,
                warehouseId: testWarehouseRoastedId,
                type: 'ROASTED',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 20,
                availableWeightKg: 20,
                reservedWeightKg: 0,
            },
        });
        try {
            await expect(service.create({
                originId: testOriginId,
                roastLevel: client_1.RoastLevel.MEDIUM,
                plannedInputKg: 40,
                lots: [
                    { lotId: testRoastedLot1Id, quantityKg: 20 },
                    { lotId: mixedLot.id, quantityKg: 20 },
                ],
            })).rejects.toThrow(/Origin mismatch: Grinding batches cannot mix different coffee origins/i);
        }
        finally {
            await prisma.inventoryLot.delete({ where: { id: mixedLot.id } });
        }
    });
    it('2. should schedule grinding job and atomically reserve roasted inventory', async () => {
        const job = await service.create({
            originId: testOriginId,
            roastLevel: client_1.RoastLevel.MEDIUM,
            plannedInputKg: 50,
            grindSize: 'ESPRESSO',
            machineId: testMachineId || undefined,
            notes: 'Live integration job with multi-lot roasted allocation',
            lots: [
                { lotId: testRoastedLot1Id, quantityKg: 30 },
                { lotId: testRoastedLot2Id, quantityKg: 20 },
            ],
        });
        createdJobId = job.id;
        expect(job.status).toBe('SCHEDULED');
        expect(job.plannedInputKg).toBe(50);
        const lot1Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot1Id } });
        const lot2Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot2Id } });
        expect(lot1Fresh.availableWeightKg).toBe(10);
        expect(lot1Fresh.reservedWeightKg).toBe(30);
        expect(lot2Fresh.availableWeightKg).toBe(10);
        expect(lot2Fresh.reservedWeightKg).toBe(20);
    });
    it('3. should transition grinding job to IN_PROGRESS', async () => {
        const started = await service.startJob(createdJobId, {
            grindSize: 'DRIP_FILTER',
            notes: 'Started grinding on grinder',
        });
        expect(started.status).toBe('IN_PROGRESS');
        expect(started.startedAt).toBeDefined();
        expect(started.grindSize).toBe('DRIP_FILTER');
    });
    it('4. should reject output exceeding input (physical loss rule)', async () => {
        await expect(service.completeJob(createdJobId, {
            actualInputKg: 50,
            actualOutputKg: 53,
        })).rejects.toThrow(/cannot exceed roasted whole bean input weight/i);
    });
    it('5. should complete job, deduct roasted stock via FIFO, register ground coffee, and write ledgers', async () => {
        const result = await service.completeJob(createdJobId, {
            actualInputKg: 50,
            actualOutputKg: 49.0,
            notes: 'Completed grinding run smoothly',
        });
        expect(result.status).toBe('COMPLETED');
        expect(result.actualInputKg).toBe(50);
        expect(result.actualOutputKg).toBe(49.0);
        expect(result.lossKg).toBe(1.0);
        expect(result.yieldPercent).toBe(98.0);
        expect(result.lossPercent).toBe(2.0);
        createdGroundLotId = result.outputLot.id;
        const groundLot = await prisma.inventoryLot.findUnique({
            where: { id: createdGroundLotId },
            include: { warehouses: true },
        });
        expect(groundLot).toBeDefined();
        expect(groundLot.type).toBe('GROUND');
        expect(groundLot.totalWeightKg).toBe(49.0);
        expect(groundLot.availableWeightKg).toBe(49.0);
        expect(groundLot.roastLevel).toBe(client_1.RoastLevel.MEDIUM);
        expect(groundLot.originId).toBe(testOriginId);
        expect(groundLot.warehouseId).toBe(testWarehouseGroundId);
        const lot1Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot1Id } });
        const lot2Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot2Id } });
        expect(lot1Fresh.totalWeightKg).toBe(10);
        expect(lot1Fresh.reservedWeightKg).toBe(0);
        expect(lot2Fresh.totalWeightKg).toBe(10);
        expect(lot2Fresh.reservedWeightKg).toBe(0);
        const ledgersOut = await prisma.inventoryLedger.findMany({
            where: {
                lotId: { in: [testRoastedLot1Id, testRoastedLot2Id] },
                type: 'OUT',
            },
        });
        expect(ledgersOut.length).toBeGreaterThanOrEqual(2);
        const ledgersIn = await prisma.inventoryLedger.findMany({
            where: {
                lotId: createdGroundLotId,
                type: 'IN',
            },
        });
        expect(ledgersIn.length).toBe(1);
        expect(ledgersIn[0].quantity).toBe(49.0);
    });
    it('6. should return 5-tier traceability genealogy', async () => {
        const trace = await service.getTraceability(createdJobId);
        expect(trace.grindingJob.id).toBe(createdJobId);
        expect(trace.grindingJob.status).toBe('COMPLETED');
        expect(trace.groundOutputLot).toBeDefined();
        expect(trace.groundOutputLot.id).toBe(createdGroundLotId);
        expect(trace.groundOutputLot.totalWeightKg).toBe(49.0);
        expect(trace.sourceLotsTraceability.length).toBe(2);
    });
});
//# sourceMappingURL=grinding-workflow.spec.js.map