"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const packaging_service_1 = require("./packaging.service");
const dotenv = require("dotenv");
dotenv.config();
jest.setTimeout(60000);
describe('Live Supabase Integration: Packaging & Finished Goods Workflow', () => {
    let prisma;
    let service;
    let testOriginId;
    let otherOriginId;
    let testWarehouseRoastedId;
    let testWarehouseGroundId;
    let testWarehouseFinishedId;
    let packageSize1kgId;
    let packageSize500gId;
    let materialPlasticId;
    let materialStandardId;
    let testRoastedLot1Id;
    let testRoastedLot2Id;
    let testGroundLotId;
    let createdJob1Id;
    let createdFinishedLot1Id;
    let createdJob2Id;
    let createdFinishedLot2Id;
    let createdJob3Id;
    beforeAll(async () => {
        prisma = new client_1.PrismaClient();
        service = new packaging_service_1.PackagingService(prisma);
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
        let whFinished = await prisma.warehouse.findFirst({
            where: { OR: [{ code: 'WH-FINISHED' }, { type: 'FINISHED_GOODS' }] },
        });
        if (!whFinished) {
            whFinished = await prisma.warehouse.create({
                data: {
                    code: 'WH-FINISHED',
                    name: 'Finished Goods Store',
                    type: 'FINISHED_GOODS',
                    isActive: true,
                },
            });
        }
        testWarehouseFinishedId = whFinished.id;
        let size1kg = await prisma.packageSize.findFirst({
            where: { weightKg: 1.0, isActive: true },
        });
        if (!size1kg) {
            size1kg = await prisma.packageSize.create({
                data: { name: '1kg', weightKg: 1.0, isActive: true },
            });
        }
        packageSize1kgId = size1kg.id;
        let size500g = await prisma.packageSize.findFirst({
            where: { weightKg: 0.5, isActive: true },
        });
        if (!size500g) {
            size500g = await prisma.packageSize.create({
                data: { name: '500g', weightKg: 0.5, isActive: true },
            });
        }
        packageSize500gId = size500g.id;
        let matStandard = await prisma.packingMaterial.findFirst({
            where: { name: { contains: 'Standard' } },
        });
        if (!matStandard) {
            matStandard = await prisma.packingMaterial.create({
                data: {
                    name: 'Standard packaging',
                    unit: 'bags',
                    stockQty: 5000,
                    unitCost: 25.0,
                    isActive: true,
                },
            });
        }
        materialStandardId = matStandard.id;
        let matPlastic = await prisma.packingMaterial.findFirst({
            where: { name: { contains: 'Transparent' } },
        });
        if (!matPlastic) {
            matPlastic = await prisma.packingMaterial.create({
                data: {
                    name: 'Transparent plastic packaging',
                    unit: 'bags',
                    stockQty: 5000,
                    unitCost: 15.0,
                    isActive: true,
                },
            });
        }
        materialPlasticId = matPlastic.id;
        const rand = Math.floor(Math.random() * 9000 + 1000);
        const roasted1 = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-PKG-ROAST-A-${rand}`,
                originId: testOriginId,
                warehouseId: testWarehouseRoastedId,
                type: 'ROASTED',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 30,
                availableWeightKg: 30,
                reservedWeightKg: 0,
                isActive: true,
                notes: 'Live integration packaging test roasted lot A',
            },
        });
        testRoastedLot1Id = roasted1.id;
        const roasted2 = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-PKG-ROAST-B-${rand}`,
                originId: testOriginId,
                warehouseId: testWarehouseRoastedId,
                type: 'ROASTED',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 20,
                availableWeightKg: 20,
                reservedWeightKg: 0,
                isActive: true,
                notes: 'Live integration packaging test roasted lot B',
            },
        });
        testRoastedLot2Id = roasted2.id;
        const ground1 = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-PKG-GROUND-${rand}`,
                originId: testOriginId,
                warehouseId: testWarehouseGroundId,
                type: 'GROUND',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 25,
                availableWeightKg: 25,
                reservedWeightKg: 0,
                isActive: true,
                notes: 'Live integration packaging test ground lot',
            },
        });
        testGroundLotId = ground1.id;
    });
    afterAll(async () => {
        if (createdFinishedLot1Id) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: createdFinishedLot1Id } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: createdFinishedLot1Id } }).catch(() => { });
        }
        if (createdFinishedLot2Id) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: createdFinishedLot2Id } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: createdFinishedLot2Id } }).catch(() => { });
        }
        if (createdJob1Id) {
            await prisma.packingJobLot.deleteMany({ where: { packingJobId: createdJob1Id } }).catch(() => { });
            await prisma.packingJob.delete({ where: { id: createdJob1Id } }).catch(() => { });
        }
        if (createdJob2Id) {
            await prisma.packingJobLot.deleteMany({ where: { packingJobId: createdJob2Id } }).catch(() => { });
            await prisma.packingJob.delete({ where: { id: createdJob2Id } }).catch(() => { });
        }
        if (createdJob3Id) {
            await prisma.packingJobLot.deleteMany({ where: { packingJobId: createdJob3Id } }).catch(() => { });
            await prisma.packingJob.delete({ where: { id: createdJob3Id } }).catch(() => { });
        }
        if (testRoastedLot1Id) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: testRoastedLot1Id } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: testRoastedLot1Id } }).catch(() => { });
        }
        if (testRoastedLot2Id) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: testRoastedLot2Id } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: testRoastedLot2Id } }).catch(() => { });
        }
        if (testGroundLotId) {
            await prisma.inventoryLedger.deleteMany({ where: { lotId: testGroundLotId } }).catch(() => { });
            await prisma.inventoryLot.delete({ where: { id: testGroundLotId } }).catch(() => { });
        }
        await prisma.$disconnect();
    });
    it('1. should enforce product form consistency and origin consistency on live DB', async () => {
        await expect(service.create({
            productForm: 'WHOLE_BEAN',
            originId: testOriginId,
            roastLevel: client_1.RoastLevel.MEDIUM,
            packageSizeId: packageSize1kgId,
            materialId: materialStandardId,
            plannedQuantity: 25,
            lots: [{ lotId: testGroundLotId, quantityKg: 25 }],
        })).rejects.toThrow(/must consume "ROASTED" bulk inventory/i);
        const diffOriginLot = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-DIFF-ORIGIN-${Math.floor(Math.random() * 9000 + 1000)}`,
                originId: otherOriginId,
                warehouseId: testWarehouseRoastedId,
                type: 'ROASTED',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 10,
                availableWeightKg: 10,
                reservedWeightKg: 0,
            },
        });
        try {
            await expect(service.create({
                productForm: 'WHOLE_BEAN',
                originId: testOriginId,
                roastLevel: client_1.RoastLevel.MEDIUM,
                packageSizeId: packageSize1kgId,
                materialId: materialStandardId,
                plannedQuantity: 30,
                lots: [
                    { lotId: testRoastedLot1Id, quantityKg: 20 },
                    { lotId: diffOriginLot.id, quantityKg: 10 },
                ],
            })).rejects.toThrow(/Origin mismatch: Packaging jobs cannot mix different coffee origins/i);
        }
        finally {
            await prisma.inventoryLot.delete({ where: { id: diffOriginLot.id } });
        }
    });
    it('2. should schedule WHOLE_BEAN packaging job and atomically reserve roasted coffee lots', async () => {
        const job = await service.create({
            productForm: 'WHOLE_BEAN',
            originId: testOriginId,
            roastLevel: client_1.RoastLevel.MEDIUM,
            packageSizeId: packageSize1kgId,
            materialId: materialStandardId,
            plannedQuantity: 50,
            notes: 'Whole bean 1kg bags run',
            lots: [
                { lotId: testRoastedLot1Id, quantityKg: 30 },
                { lotId: testRoastedLot2Id, quantityKg: 20 },
            ],
        });
        createdJob1Id = job.id;
        expect(job.status).toBe('SCHEDULED');
        expect(job.plannedQuantity).toBe(50);
        expect(job.productForm).toBe('WHOLE_BEAN');
        const lot1Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot1Id } });
        const lot2Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot2Id } });
        expect(lot1Fresh.availableWeightKg).toBe(0);
        expect(lot1Fresh.reservedWeightKg).toBe(30);
        expect(lot2Fresh.availableWeightKg).toBe(0);
        expect(lot2Fresh.reservedWeightKg).toBe(20);
    });
    it('3. should start WHOLE_BEAN packaging job and transition to IN_PROGRESS', async () => {
        const started = await service.startJob(createdJob1Id, 'Commenced packaging into 1kg standard pouches');
        expect(started.status).toBe('IN_PROGRESS');
    });
    it('4. should reject completion when packaged output weight exceeds coffee input (physical mass guard)', async () => {
        await expect(service.complete(createdJob1Id, {
            actualCoffeeConsumedKg: 50,
            actualQuantity: 55,
            damagedPackages: 0,
        })).rejects.toThrow(/cannot exceed bulk coffee consumed/i);
    });
    it('5. should complete WHOLE_BEAN job, deduct materials, consume roasted coffee, record yield/loss, and create finished goods lot', async () => {
        const initialMaterial = await prisma.packingMaterial.findUnique({ where: { id: materialStandardId } });
        const initialStock = initialMaterial.stockQty;
        const result = await service.complete(createdJob1Id, {
            actualCoffeeConsumedKg: 50,
            actualQuantity: 49,
            damagedPackages: 1,
            notes: 'Completed 1kg whole bean packaging run successfully',
        });
        expect(result.status).toBe('COMPLETED');
        expect(result.actualQuantity).toBe(49);
        expect(result.damagedPackages).toBe(1);
        expect(result.actualPackagedWeightKg).toBe(49.0);
        expect(result.coffeeLossKg).toBe(1.0);
        expect(result.yieldPercent).toBe(98.0);
        expect(result.lossPercent).toBe(2.0);
        createdFinishedLot1Id = result.finishedGoodsLot.id;
        const finishedLot = await prisma.inventoryLot.findUnique({
            where: { id: createdFinishedLot1Id },
            include: { package_sizes: true, packing_materials: true, warehouses: true },
        });
        expect(finishedLot).toBeDefined();
        expect(finishedLot.type).toBe('PACKED');
        expect(finishedLot.productForm).toBe('WHOLE_BEAN');
        expect(finishedLot.packageCount).toBe(49);
        expect(finishedLot.totalWeightKg).toBe(49.0);
        expect(finishedLot.availableWeightKg).toBe(49.0);
        expect(finishedLot.packageSizeId).toBe(packageSize1kgId);
        expect(finishedLot.packagingMaterialId).toBe(materialStandardId);
        expect(finishedLot.warehouseId).toBe(testWarehouseFinishedId);
        const updatedMaterial = await prisma.packingMaterial.findUnique({ where: { id: materialStandardId } });
        expect(updatedMaterial.stockQty).toBe(initialStock - 50);
        const lot1Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot1Id } });
        const lot2Fresh = await prisma.inventoryLot.findUnique({ where: { id: testRoastedLot2Id } });
        expect(lot1Fresh.totalWeightKg).toBe(0);
        expect(lot1Fresh.reservedWeightKg).toBe(0);
        expect(lot2Fresh.totalWeightKg).toBe(0);
        expect(lot2Fresh.reservedWeightKg).toBe(0);
        const ledgersOut = await prisma.inventoryLedger.findMany({
            where: { lotId: { in: [testRoastedLot1Id, testRoastedLot2Id] }, type: 'OUT' },
        });
        expect(ledgersOut.length).toBeGreaterThanOrEqual(2);
        const ledgersIn = await prisma.inventoryLedger.findMany({
            where: { lotId: createdFinishedLot1Id, type: 'IN' },
        });
        expect(ledgersIn.length).toBe(1);
        expect(ledgersIn[0].quantity).toBe(49.0);
    });
    it('6. should execute GROUND coffee packaging workflow and produce finished goods', async () => {
        const job = await service.create({
            productForm: 'GROUND',
            originId: testOriginId,
            roastLevel: client_1.RoastLevel.MEDIUM,
            packageSizeId: packageSize500gId,
            materialId: materialPlasticId,
            plannedQuantity: 50,
            lots: [{ lotId: testGroundLotId, quantityKg: 25 }],
        });
        createdJob2Id = job.id;
        expect(job.status).toBe('SCHEDULED');
        expect(job.productForm).toBe('GROUND');
        await service.startJob(createdJob2Id, 'Packaging ground coffee into 500g bags');
        const completed = await service.complete(createdJob2Id, {
            actualCoffeeConsumedKg: 25,
            actualQuantity: 50,
            damagedPackages: 0,
        });
        expect(completed.status).toBe('COMPLETED');
        expect(completed.actualQuantity).toBe(50);
        expect(completed.actualPackagedWeightKg).toBe(25.0);
        expect(completed.yieldPercent).toBe(100.0);
        expect(completed.lossPercent).toBe(0.0);
        createdFinishedLot2Id = completed.finishedGoodsLot.id;
        const finishedLot = await prisma.inventoryLot.findUnique({
            where: { id: createdFinishedLot2Id },
        });
        expect(finishedLot.type).toBe('PACKED');
        expect(finishedLot.productForm).toBe('GROUND');
        expect(finishedLot.packageCount).toBe(50);
        expect(finishedLot.totalWeightKg).toBe(25.0);
    });
    it('7. should return full 5-tier traceability genealogy for packaging jobs', async () => {
        const trace = await service.getTraceability(createdJob1Id);
        expect(trace.packagingJob.id).toBe(createdJob1Id);
        expect(trace.packagingJob.status).toBe('COMPLETED');
        expect(trace.finishedGoodsLot).toBeDefined();
        expect(trace.finishedGoodsLot.id).toBe(createdFinishedLot1Id);
        expect(trace.finishedGoodsLot.packageCount).toBe(49);
        expect(trace.sourceLotsTraceability.length).toBe(2);
    });
    it('8. should cancel scheduled packaging job and release reserved inventory', async () => {
        const cancelLot = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-PKG-CANCEL-${Math.floor(Math.random() * 9000 + 1000)}`,
                originId: testOriginId,
                warehouseId: testWarehouseRoastedId,
                type: 'ROASTED',
                roastLevel: client_1.RoastLevel.MEDIUM,
                totalWeightKg: 15,
                availableWeightKg: 15,
                reservedWeightKg: 0,
            },
        });
        try {
            const job = await service.create({
                productForm: 'WHOLE_BEAN',
                originId: testOriginId,
                roastLevel: client_1.RoastLevel.MEDIUM,
                packageSizeId: packageSize1kgId,
                materialId: materialStandardId,
                plannedQuantity: 10,
                lots: [{ lotId: cancelLot.id, quantityKg: 10 }],
            });
            createdJob3Id = job.id;
            let fresh = await prisma.inventoryLot.findUnique({ where: { id: cancelLot.id } });
            expect(fresh.reservedWeightKg).toBe(10);
            expect(fresh.availableWeightKg).toBe(5);
            const cancelled = await service.cancel(createdJob3Id);
            expect(cancelled.success).toBe(true);
            const jobFresh = await prisma.packingJob.findUnique({ where: { id: createdJob3Id } });
            expect(jobFresh.status).toBe('CANCELLED');
            fresh = await prisma.inventoryLot.findUnique({ where: { id: cancelLot.id } });
            expect(fresh.reservedWeightKg).toBe(0);
            expect(fresh.availableWeightKg).toBe(15);
        }
        finally {
            await prisma.inventoryLot.delete({ where: { id: cancelLot.id } }).catch(() => { });
        }
    });
    it('9. should replenish packaging material stock correctly', async () => {
        const mat = await prisma.packingMaterial.findUnique({ where: { id: materialStandardId } });
        const prevStock = mat.stockQty;
        const replenished = await service.replenishPackagingMaterial(materialStandardId, {
            quantity: 500,
            notes: 'Received new batch of standard packaging bags',
        });
        expect(replenished.stockQty).toBe(prevStock + 500);
    });
});
//# sourceMappingURL=packaging-workflow.spec.js.map