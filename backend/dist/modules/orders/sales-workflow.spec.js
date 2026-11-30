"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const orders_service_1 = require("./orders.service");
const customers_service_1 = require("../customers/customers.service");
const dotenv = require("dotenv");
dotenv.config();
jest.setTimeout(60000);
describe('Live Supabase Integration: Sales Management, Customer Orders & Inventory Reservation', () => {
    let prisma;
    let ordersService;
    let customersService;
    let testOriginId;
    let testPackageSize1kgId;
    let testPackageSize500gId;
    let testWarehouseFinishedId;
    let testCustomerId;
    let testManagerId;
    let testSalesRepId;
    let testFinishedLot1Id;
    let testFinishedLot2Id;
    let createdOrder1Id;
    let createdOrder2Id;
    let createdOrder3Id;
    beforeAll(async () => {
        prisma = new client_1.PrismaClient();
        ordersService = new orders_service_1.OrdersService(prisma);
        customersService = new customers_service_1.CustomersService(prisma);
        const rand = Math.floor(Math.random() * 9000 + 1000);
        const origin = await prisma.coffeeOrigin.create({
            data: {
                code: `YIRG-SLS-${rand}`,
                name: `Yirgacheffe Sales Test ${rand}`,
                region: 'Gedeo, SNNPR',
            },
        });
        testOriginId = origin.id;
        let size1kg = await prisma.packageSize.findFirst({ where: { weightKg: 1.0, isActive: true } });
        if (!size1kg) {
            size1kg = await prisma.packageSize.create({
                data: { name: '1kg', weightKg: 1.0, isActive: true },
            });
        }
        testPackageSize1kgId = size1kg.id;
        let size500g = await prisma.packageSize.findFirst({ where: { weightKg: 0.5, isActive: true } });
        if (!size500g) {
            size500g = await prisma.packageSize.create({
                data: { name: '500g', weightKg: 0.5, isActive: true },
            });
        }
        testPackageSize500gId = size500g.id;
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
        let manager = await prisma.user.findFirst({
            where: { role: client_1.UserRole.GENERAL_MANAGER, status: 'ACTIVE' },
        });
        if (!manager) {
            manager = await prisma.user.findFirst({ where: { status: 'ACTIVE' } });
        }
        testManagerId = manager.id;
        let salesRep = await prisma.user.findFirst({
            where: { role: client_1.UserRole.SALES_REP, status: 'ACTIVE' },
        });
        if (!salesRep) {
            salesRep = manager;
        }
        testSalesRepId = salesRep.id;
        const customer = await customersService.create({
            name: `Addis Boutique Hotel ${rand}`,
            phone: `+251911${rand}00`,
            contactPerson: 'Dawit Mengistu',
            businessType: 'HOTEL',
            city: 'Addis Ababa',
            address: 'Kazanchis Business District',
            paymentTermsDays: 30,
            creditLimit: 150000,
        });
        testCustomerId = customer.id;
        const fgLot1 = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-FG-SALES-A-${rand}`,
                originId: testOriginId,
                warehouseId: testWarehouseFinishedId,
                type: 'PACKED',
                productForm: 'WHOLE_BEAN',
                roastLevel: client_1.RoastLevel.MEDIUM,
                packageSizeId: testPackageSize1kgId,
                packageCount: 50,
                totalWeightKg: 50.0,
                availableWeightKg: 50.0,
                reservedWeightKg: 0,
                isActive: true,
                notes: 'Live integration test finished goods lot A',
            },
        });
        testFinishedLot1Id = fgLot1.id;
        const fgLot2 = await prisma.inventoryLot.create({
            data: {
                lotNo: `TEST-FG-SALES-B-${rand}`,
                originId: testOriginId,
                warehouseId: testWarehouseFinishedId,
                type: 'PACKED',
                productForm: 'GROUND',
                roastLevel: client_1.RoastLevel.MEDIUM,
                packageSizeId: testPackageSize500gId,
                packageCount: 40,
                totalWeightKg: 20.0,
                availableWeightKg: 20.0,
                reservedWeightKg: 0,
                isActive: true,
                notes: 'Live integration test finished goods lot B',
            },
        });
        testFinishedLot2Id = fgLot2.id;
    });
    afterAll(async () => {
        if (createdOrder1Id) {
            await prisma.inventoryReservation.deleteMany({ where: { orderId: createdOrder1Id } }).catch(() => { });
            await prisma.orderLineItem.deleteMany({ where: { orderId: createdOrder1Id } }).catch(() => { });
            await prisma.order.delete({ where: { id: createdOrder1Id } }).catch(() => { });
        }
        if (createdOrder2Id) {
            await prisma.inventoryReservation.deleteMany({ where: { orderId: createdOrder2Id } }).catch(() => { });
            await prisma.orderLineItem.deleteMany({ where: { orderId: createdOrder2Id } }).catch(() => { });
            await prisma.order.delete({ where: { id: createdOrder2Id } }).catch(() => { });
        }
        if (createdOrder3Id) {
            await prisma.inventoryReservation.deleteMany({ where: { orderId: createdOrder3Id } }).catch(() => { });
            await prisma.orderLineItem.deleteMany({ where: { orderId: createdOrder3Id } }).catch(() => { });
            await prisma.order.delete({ where: { id: createdOrder3Id } }).catch(() => { });
        }
        if (testFinishedLot1Id) {
            await prisma.inventoryLot.delete({ where: { id: testFinishedLot1Id } }).catch(() => { });
        }
        if (testFinishedLot2Id) {
            await prisma.inventoryLot.delete({ where: { id: testFinishedLot2Id } }).catch(() => { });
        }
        if (testCustomerId) {
            await prisma.customer.delete({ where: { id: testCustomerId } }).catch(() => { });
        }
        if (testOriginId) {
            await prisma.coffeeOrigin.delete({ where: { id: testOriginId } }).catch(() => { });
        }
        await prisma.$disconnect();
    });
    it('1. should inspect finished goods availability matching product specifications', async () => {
        const availabilityWholeBean = await ordersService.getFinishedGoodsAvailability({
            productForm: 'WHOLE_BEAN',
            originId: testOriginId,
            roastLevel: client_1.RoastLevel.MEDIUM,
            packageSizeId: testPackageSize1kgId,
            quantity: 30,
        });
        expect(availabilityWholeBean.totalAvailablePackages).toBeGreaterThanOrEqual(50);
        expect(availabilityWholeBean.isShortage).toBe(false);
        expect(availabilityWholeBean.availabilityStatus).toBe('FULLY_AVAILABLE');
        const shortageCheck = await ordersService.getFinishedGoodsAvailability({
            productForm: 'GROUND',
            originId: testOriginId,
            roastLevel: client_1.RoastLevel.MEDIUM,
            packageSizeId: testPackageSize500gId,
            quantity: 100,
        });
        expect(shortageCheck.isShortage).toBe(true);
        expect(shortageCheck.availabilityStatus).toBe('PARTIALLY_AVAILABLE');
    });
    it('2. should create sales order with multiple product lines and authoritative 15% VAT calculation', async () => {
        const order = await ordersService.create({
            customerId: testCustomerId,
            deliveryDate: new Date(Date.now() + 86400000 * 3).toISOString(),
            paymentTerms: 'NET_30',
            submitForApproval: false,
            notes: 'VIP hotel order for executive lounge',
            lineItems: [
                {
                    productForm: 'WHOLE_BEAN',
                    originId: testOriginId,
                    roastLevel: client_1.RoastLevel.MEDIUM,
                    packageSizeId: testPackageSize1kgId,
                    quantity: 30,
                    unitPrice: 800.0,
                },
                {
                    productForm: 'GROUND',
                    originId: testOriginId,
                    roastLevel: client_1.RoastLevel.MEDIUM,
                    packageSizeId: testPackageSize500gId,
                    quantity: 20,
                    unitPrice: 450.0,
                },
            ],
        }, testSalesRepId);
        createdOrder1Id = order.id;
        expect(order.status).toBe(client_1.OrderStatus.DRAFT);
        expect(order.subtotal).toBe(33000.0);
        expect(order.taxAmount).toBe(4950.0);
        expect(order.totalAmount).toBe(37950.0);
        expect(order.order_line_items.length).toBe(2);
    });
    it('3. should check feasibility of all line items on live finished goods stock', async () => {
        const feasibility = await ordersService.checkFeasibility(createdOrder1Id);
        expect(feasibility.orderId).toBe(createdOrder1Id);
        expect(feasibility.allFeasible).toBe(true);
        expect(feasibility.overallStatus).toBe('READY_TO_RESERVE');
        expect(feasibility.checks.length).toBe(2);
    });
    it('4. should submit DRAFT order for Manager review (sets status PENDING_APPROVAL)', async () => {
        const submitted = await ordersService.submitForApproval(createdOrder1Id, testSalesRepId);
        expect(submitted.status).toBe(client_1.OrderStatus.PENDING_APPROVAL);
    });
    it('5. should review and approve order as Manager, atomically reserving finished goods', async () => {
        const initialLot1 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } });
        const initialLot2 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot2Id } });
        const approved = await ordersService.approve(createdOrder1Id, testManagerId, {
            autoReserve: true,
            notes: 'Approved with standard hotel discount terms.',
        });
        expect(approved.status).toBe(client_1.OrderStatus.CONFIRMED);
        expect(approved.approvedById).toBe(testManagerId);
        expect(approved.approvedAt).toBeDefined();
        const freshLot1 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } });
        expect(freshLot1.availableWeightKg).toBe(20.0);
        expect(freshLot1.reservedWeightKg).toBe(30.0);
        expect(freshLot1.totalWeightKg).toBe(initialLot1.totalWeightKg);
        const freshLot2 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot2Id } });
        expect(freshLot2.availableWeightKg).toBe(10.0);
        expect(freshLot2.reservedWeightKg).toBe(10.0);
        expect(freshLot2.totalWeightKg).toBe(initialLot2.totalWeightKg);
        const reservations = await ordersService.getOrderReservations(createdOrder1Id);
        expect(reservations.length).toBeGreaterThanOrEqual(2);
        expect(reservations.every((r) => r.status === 'ACTIVE')).toBe(true);
    });
    it('6. should reject competing order when stock is already reserved', async () => {
        const competingOrder = await ordersService.create({
            customerId: testCustomerId,
            submitForApproval: true,
            lineItems: [
                {
                    productForm: 'WHOLE_BEAN',
                    originId: testOriginId,
                    roastLevel: client_1.RoastLevel.MEDIUM,
                    packageSizeId: testPackageSize1kgId,
                    quantity: 30,
                    unitPrice: 800.0,
                },
            ],
        }, testSalesRepId);
        createdOrder2Id = competingOrder.id;
        const feasibility = await ordersService.checkFeasibility(createdOrder2Id);
        expect(feasibility.allFeasible).toBe(false);
        expect(feasibility.overallStatus).toBe('STOCK_SHORTAGE');
        const res = await ordersService.approve(createdOrder2Id, testManagerId, { autoReserve: true });
        expect(res.status).toBe(client_1.OrderStatus.APPROVED);
    });
    it('7. should execute Manager Rejection workflow with mandatory reason and zero reservations', async () => {
        const rejectedOrder = await ordersService.create({
            customerId: testCustomerId,
            submitForApproval: true,
            lineItems: [
                {
                    productForm: 'WHOLE_BEAN',
                    originId: testOriginId,
                    roastLevel: client_1.RoastLevel.MEDIUM,
                    packageSizeId: testPackageSize1kgId,
                    quantity: 5,
                    unitPrice: 800.0,
                },
            ],
        }, testSalesRepId);
        createdOrder3Id = rejectedOrder.id;
        const rejected = await ordersService.reject(createdOrder3Id, testManagerId, {
            reason: 'Client exceeds 30-day commercial credit terms limit.',
        });
        expect(rejected.status).toBe(client_1.OrderStatus.REJECTED);
        expect(rejected.rejectedById).toBe(testManagerId);
        expect(rejected.rejectionReason).toBe('Client exceeds 30-day commercial credit terms limit.');
        const reservations = await ordersService.getOrderReservations(createdOrder3Id);
        expect(reservations.length).toBe(0);
    });
    it('8. should cancel order and safely release active inventory reservations', async () => {
        const initialAvailable1 = (await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } })).availableWeightKg;
        const initialReserved1 = (await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } })).reservedWeightKg;
        const cancelled = await ordersService.cancel(createdOrder1Id, testManagerId, 'Customer rescheduled corporate event.');
        expect(cancelled.status).toBe(client_1.OrderStatus.CANCELLED);
        expect(cancelled.cancellationReason).toBe('Customer rescheduled corporate event.');
        const freshLot1 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } });
        expect(freshLot1.availableWeightKg).toBe(initialAvailable1 + 30.0);
        expect(freshLot1.reservedWeightKg).toBe(initialReserved1 - 30.0);
        const reservations = await ordersService.getOrderReservations(createdOrder1Id);
        expect(reservations.every((r) => r.status === 'RELEASED')).toBe(true);
    });
    it('9. should return complete customer order history', async () => {
        const history = await customersService.getCustomerOrders(testCustomerId);
        expect(history.length).toBeGreaterThanOrEqual(2);
        expect(history.some((o) => o.id === createdOrder1Id)).toBe(true);
    });
    afterAll(async () => {
        await prisma.$disconnect();
    });
});
//# sourceMappingURL=sales-workflow.spec.js.map