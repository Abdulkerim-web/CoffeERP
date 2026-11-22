import { PrismaClient, RoastLevel, OrderStatus, UserRole } from '@prisma/client';
import { OrdersService } from './orders.service';
import { CustomersService } from '../customers/customers.service';
import * as dotenv from 'dotenv';

dotenv.config();
jest.setTimeout(60000);

describe('Live Supabase Integration: Sales Management, Customer Orders & Inventory Reservation', () => {
  let prisma: PrismaClient;
  let ordersService: OrdersService;
  let customersService: CustomersService;

  // Test entities
  let testOriginId: string;
  let testPackageSize1kgId: string;
  let testPackageSize500gId: string;
  let testWarehouseFinishedId: string;
  let testCustomerId: string;
  let testManagerId: string;
  let testSalesRepId: string;

  // Tracked finished goods lots
  let testFinishedLot1Id: string;
  let testFinishedLot2Id: string;
  let createdOrder1Id: string;
  let createdOrder2Id: string;
  let createdOrder3Id: string;

  beforeAll(async () => {
    prisma = new PrismaClient();
    ordersService = new OrdersService(prisma as any);
    customersService = new CustomersService(prisma as any);

    // 1. Create isolated test origin for this test run
    const rand = Math.floor(Math.random() * 9000 + 1000);
    const origin = await prisma.coffeeOrigin.create({
      data: {
        code: `YIRG-SLS-${rand}`,
        name: `Yirgacheffe Sales Test ${rand}`,
        region: 'Gedeo, SNNPR',
      },
    });
    testOriginId = origin.id;

    // 2. Resolve package sizes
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

    // 3. Resolve warehouse WH-FINISHED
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

    // 4. Resolve or create test users (Manager and Sales Rep)
    let manager = await prisma.user.findFirst({
      where: { role: UserRole.GENERAL_MANAGER, status: 'ACTIVE' },
    });
    if (!manager) {
      manager = await prisma.user.findFirst({ where: { status: 'ACTIVE' } });
    }
    testManagerId = manager!.id;

    let salesRep = await prisma.user.findFirst({
      where: { role: UserRole.SALES_REP, status: 'ACTIVE' },
    });
    if (!salesRep) {
      salesRep = manager;
    }
    testSalesRepId = salesRep!.id;

    // 5. Create test customer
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

    // 6. Create 2 test finished goods inventory lots in WH-FINISHED
    // Lot 1: 50 bags × 1kg (Whole Bean, Yirgacheffe Medium)
    const fgLot1 = await prisma.inventoryLot.create({
      data: {
        lotNo: `TEST-FG-SALES-A-${rand}`,
        originId: testOriginId,
        warehouseId: testWarehouseFinishedId,
        type: 'PACKED',
        productForm: 'WHOLE_BEAN',
        roastLevel: RoastLevel.MEDIUM,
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

    // Lot 2: 40 bags × 500g (Ground Coffee, Yirgacheffe Medium)
    const fgLot2 = await prisma.inventoryLot.create({
      data: {
        lotNo: `TEST-FG-SALES-B-${rand}`,
        originId: testOriginId,
        warehouseId: testWarehouseFinishedId,
        type: 'PACKED',
        productForm: 'GROUND',
        roastLevel: RoastLevel.MEDIUM,
        packageSizeId: testPackageSize500gId,
        packageCount: 40,
        totalWeightKg: 20.0, // 40 * 0.5kg
        availableWeightKg: 20.0,
        reservedWeightKg: 0,
        isActive: true,
        notes: 'Live integration test finished goods lot B',
      },
    });
    testFinishedLot2Id = fgLot2.id;
  });

  afterAll(async () => {
    // Teardown test entities
    if (createdOrder1Id) {
      await prisma.inventoryReservation.deleteMany({ where: { orderId: createdOrder1Id } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { orderId: createdOrder1Id } }).catch(() => {});
      await prisma.order.delete({ where: { id: createdOrder1Id } }).catch(() => {});
    }
    if (createdOrder2Id) {
      await prisma.inventoryReservation.deleteMany({ where: { orderId: createdOrder2Id } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { orderId: createdOrder2Id } }).catch(() => {});
      await prisma.order.delete({ where: { id: createdOrder2Id } }).catch(() => {});
    }
    if (createdOrder3Id) {
      await prisma.inventoryReservation.deleteMany({ where: { orderId: createdOrder3Id } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { orderId: createdOrder3Id } }).catch(() => {});
      await prisma.order.delete({ where: { id: createdOrder3Id } }).catch(() => {});
    }
    if (testFinishedLot1Id) {
      await prisma.inventoryLot.delete({ where: { id: testFinishedLot1Id } }).catch(() => {});
    }
    if (testFinishedLot2Id) {
      await prisma.inventoryLot.delete({ where: { id: testFinishedLot2Id } }).catch(() => {});
    }
    if (testCustomerId) {
      await prisma.customer.delete({ where: { id: testCustomerId } }).catch(() => {});
    }
    if (testOriginId) {
      await prisma.coffeeOrigin.delete({ where: { id: testOriginId } }).catch(() => {});
    }

    await prisma.$disconnect();
  });

  it('1. should inspect finished goods availability matching product specifications', async () => {
    const availabilityWholeBean = await ordersService.getFinishedGoodsAvailability({
      productForm: 'WHOLE_BEAN',
      originId: testOriginId,
      roastLevel: RoastLevel.MEDIUM,
      packageSizeId: testPackageSize1kgId,
      quantity: 30, // Request 30 bags (50 available)
    });

    expect(availabilityWholeBean.totalAvailablePackages).toBeGreaterThanOrEqual(50);
    expect(availabilityWholeBean.isShortage).toBe(false);
    expect(availabilityWholeBean.availabilityStatus).toBe('FULLY_AVAILABLE');

    // Request shortage
    const shortageCheck = await ordersService.getFinishedGoodsAvailability({
      productForm: 'GROUND',
      originId: testOriginId,
      roastLevel: RoastLevel.MEDIUM,
      packageSizeId: testPackageSize500gId,
      quantity: 100, // Request 100 bags (only 40 available)
    });

    expect(shortageCheck.isShortage).toBe(true);
    expect(shortageCheck.availabilityStatus).toBe('PARTIALLY_AVAILABLE');
  });

  it('2. should create sales order with multiple product lines and authoritative 15% VAT calculation', async () => {
    // Create multi-line sales order:
    // Line 1: 30 bags × 1kg Whole Beans @ 800 ETB = 24,000 ETB
    // Line 2: 20 bags × 500g Ground Coffee @ 450 ETB = 9,000 ETB
    // Subtotal = 33,000 ETB, VAT (15%) = 4,950 ETB, Total = 37,950 ETB
    const order = await ordersService.create(
      {
        customerId: testCustomerId,
        deliveryDate: new Date(Date.now() + 86400000 * 3).toISOString(),
        paymentTerms: 'NET_30',
        submitForApproval: false, // Save as DRAFT first
        notes: 'VIP hotel order for executive lounge',
        lineItems: [
          {
            productForm: 'WHOLE_BEAN',
            originId: testOriginId,
            roastLevel: RoastLevel.MEDIUM,
            packageSizeId: testPackageSize1kgId,
            quantity: 30,
            unitPrice: 800.0,
          },
          {
            productForm: 'GROUND',
            originId: testOriginId,
            roastLevel: RoastLevel.MEDIUM,
            packageSizeId: testPackageSize500gId,
            quantity: 20,
            unitPrice: 450.0,
          },
        ],
      },
      testSalesRepId,
    );

    createdOrder1Id = order.id;
    expect(order.status).toBe(OrderStatus.DRAFT);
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

    expect(submitted.status).toBe(OrderStatus.PENDING_APPROVAL);
  });

  it('5. should review and approve order as Manager, atomically reserving finished goods', async () => {
    const initialLot1 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } });
    const initialLot2 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot2Id } });

    const approved = await ordersService.approve(createdOrder1Id, testManagerId, {
      autoReserve: true,
      notes: 'Approved with standard hotel discount terms.',
    });

    expect(approved.status).toBe(OrderStatus.CONFIRMED);
    expect(approved.approvedById).toBe(testManagerId);
    expect(approved.approvedAt).toBeDefined();

    // Verify atomic reservations in live DB:
    // Lot 1 (Whole Bean 1kg): 30 bags reserved
    // availableWeightKg: 50 - 30 = 20 kg
    // reservedWeightKg: 0 + 30 = 30 kg
    // totalWeightKg unchanged (50 kg)
    const freshLot1 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } });
    expect(freshLot1!.availableWeightKg).toBe(20.0);
    expect(freshLot1!.reservedWeightKg).toBe(30.0);
    expect(freshLot1!.totalWeightKg).toBe(initialLot1!.totalWeightKg);

    // Lot 2 (Ground Coffee 500g): 20 bags (10 kg) reserved
    // availableWeightKg: 20 - 10 = 10 kg
    // reservedWeightKg: 0 + 10 = 10 kg
    // totalWeightKg unchanged (20 kg)
    const freshLot2 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot2Id } });
    expect(freshLot2!.availableWeightKg).toBe(10.0);
    expect(freshLot2!.reservedWeightKg).toBe(10.0);
    expect(freshLot2!.totalWeightKg).toBe(initialLot2!.totalWeightKg);

    // Verify reservation records
    const reservations = await ordersService.getOrderReservations(createdOrder1Id);
    expect(reservations.length).toBeGreaterThanOrEqual(2);
    expect(reservations.every((r) => r.status === 'ACTIVE')).toBe(true);
  });

  it('6. should reject competing order when stock is already reserved', async () => {
    // Attempt to order 30 bags of Lot 1 (only 20 bags available now because 30 are reserved)
    const competingOrder = await ordersService.create(
      {
        customerId: testCustomerId,
        submitForApproval: true,
        lineItems: [
          {
            productForm: 'WHOLE_BEAN',
            originId: testOriginId,
            roastLevel: RoastLevel.MEDIUM,
            packageSizeId: testPackageSize1kgId,
            quantity: 30, // 30 > 20 available (50 - 30 reserved = 20 available)
            unitPrice: 800.0,
          },
        ],
      },
      testSalesRepId,
    );

    createdOrder2Id = competingOrder.id;

    // Feasibility check reports shortage
    const feasibility = await ordersService.checkFeasibility(createdOrder2Id);
    expect(feasibility.allFeasible).toBe(false);
    expect(feasibility.overallStatus).toBe('STOCK_SHORTAGE');

    // Manager approval cannot fully reserve
    const res = await ordersService.approve(createdOrder2Id, testManagerId, { autoReserve: true });
    // Status remains APPROVED with partial or shortage flag (not CONFIRMED)
    expect(res.status).toBe(OrderStatus.APPROVED);
  });

  it('7. should execute Manager Rejection workflow with mandatory reason and zero reservations', async () => {
    const rejectedOrder = await ordersService.create(
      {
        customerId: testCustomerId,
        submitForApproval: true,
        lineItems: [
          {
            productForm: 'WHOLE_BEAN',
            originId: testOriginId,
            roastLevel: RoastLevel.MEDIUM,
            packageSizeId: testPackageSize1kgId,
            quantity: 5,
            unitPrice: 800.0,
          },
        ],
      },
      testSalesRepId,
    );

    createdOrder3Id = rejectedOrder.id;

    // Reject with reason
    const rejected = await ordersService.reject(createdOrder3Id, testManagerId, {
      reason: 'Client exceeds 30-day commercial credit terms limit.',
    });

    expect(rejected.status).toBe(OrderStatus.REJECTED);
    expect(rejected.rejectedById).toBe(testManagerId);
    expect(rejected.rejectionReason).toBe('Client exceeds 30-day commercial credit terms limit.');

    // Zero reservations created
    const reservations = await ordersService.getOrderReservations(createdOrder3Id);
    expect(reservations.length).toBe(0);
  });

  it('8. should cancel order and safely release active inventory reservations', async () => {
    // Cancel Order 1
    const initialAvailable1 = (await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } }))!.availableWeightKg;
    const initialReserved1 = (await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } }))!.reservedWeightKg;

    const cancelled = await ordersService.cancel(createdOrder1Id, testManagerId, 'Customer rescheduled corporate event.');

    expect(cancelled.status).toBe(OrderStatus.CANCELLED);
    expect(cancelled.cancellationReason).toBe('Customer rescheduled corporate event.');

    // Verify reservations released back to available finished goods
    const freshLot1 = await prisma.inventoryLot.findUnique({ where: { id: testFinishedLot1Id } });
    expect(freshLot1!.availableWeightKg).toBe(initialAvailable1 + 30.0); // 20 + 30 = 50
    expect(freshLot1!.reservedWeightKg).toBe(initialReserved1 - 30.0); // 30 - 30 = 0

    // Reservations marked RELEASED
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

