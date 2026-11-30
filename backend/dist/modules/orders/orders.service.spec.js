"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const orders_service_1 = require("./orders.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
describe('OrdersService - Production Unit Tests', () => {
    let service;
    let mockPrismaService;
    beforeEach(async () => {
        mockPrismaService = {
            order: {
                findUnique: jest.fn(),
                findFirst: jest.fn(),
                findMany: jest.fn(),
                create: jest.fn(),
                update: jest.fn(),
                count: jest.fn(),
                groupBy: jest.fn().mockResolvedValue([]),
                aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 150000 } }),
            },
            customer: {
                findUnique: jest.fn(),
                findFirst: jest.fn(),
            },
            coffeeOrigin: {
                findUnique: jest.fn(),
            },
            packageSize: {
                findUnique: jest.fn(),
            },
            packingMaterial: {
                findUnique: jest.fn(),
            },
            inventoryLot: {
                findMany: jest.fn(),
                findUnique: jest.fn(),
                findFirst: jest.fn(),
                update: jest.fn(),
                updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                aggregate: jest.fn().mockResolvedValue({ _sum: { availableWeightKg: 500, packageCount: 500 } }),
            },
            inventoryReservation: {
                create: jest.fn(),
                createMany: jest.fn(),
                findMany: jest.fn(),
                update: jest.fn(),
            },
            user: {
                findMany: jest.fn().mockResolvedValue([]),
            },
            notification: {
                create: jest.fn().mockResolvedValue({ id: 'notif-1' }),
                createMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            $transaction: jest.fn((callback) => {
                return callback(mockPrismaService);
            }),
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                orders_service_1.OrdersService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(orders_service_1.OrdersService);
    });
    describe('create() - Sales Order Creation & Pricing', () => {
        it('should reject non-existent or inactive customer', async () => {
            mockPrismaService.customer.findUnique.mockResolvedValueOnce(null);
            await expect(service.create({
                customerId: 'invalid-cust',
                lineItems: [],
            }, 'user-1')).rejects.toThrow(/Invalid or inactive customer/i);
        });
        it('should calculate 15% VAT and subtotal authoritatively and generate collision-free orderNo', async () => {
            mockPrismaService.customer.findUnique.mockResolvedValueOnce({
                id: 'cust-1',
                name: 'Addis Grand Hotel',
                isActive: true,
                address: 'Bole Road, Addis Ababa',
                paymentTermsDays: 30,
            });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValueOnce({ id: 'orig-yirg', name: 'Yirgacheffe' });
            mockPrismaService.packageSize.findUnique.mockResolvedValueOnce({ id: 'size-1kg', name: '1kg', weightKg: 1.0, isActive: true });
            mockPrismaService.packingMaterial.findUnique.mockResolvedValueOnce({ id: 'mat-std', name: 'Standard packaging' });
            mockPrismaService.order.findFirst.mockResolvedValueOnce({ orderNo: 'ORD-2026-0005' });
            mockPrismaService.order.findUnique.mockResolvedValueOnce(null);
            mockPrismaService.order.create.mockImplementation((args) => ({
                id: 'ord-new',
                ...args.data,
                users_orders_createdByIdTousers: { name: 'Abebe Sales' },
            }));
            const result = await service.create({
                customerId: 'cust-1',
                paymentTerms: 'NET_30',
                submitForApproval: true,
                lineItems: [
                    {
                        productForm: 'WHOLE_BEAN',
                        originId: 'orig-yirg',
                        roastLevel: client_1.RoastLevel.MEDIUM,
                        packageSizeId: 'size-1kg',
                        packagingMaterialId: 'mat-std',
                        quantity: 50,
                        unitPrice: 800,
                    },
                ],
            }, 'sales-user-1');
            expect(result.orderNo).toBe(`ORD-${new Date().getFullYear()}-0006`);
            expect(result.subtotal).toBe(40000);
            expect(result.taxAmount).toBe(6000);
            expect(result.totalAmount).toBe(46000);
            expect(result.status).toBe(client_1.OrderStatus.PENDING_APPROVAL);
        });
    });
    describe('getFinishedGoodsAvailability()', () => {
        it('should query PACKED lots matching product form and report shortage', async () => {
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                {
                    id: 'lot-packed-1',
                    lotNo: 'PKG-2026-0001',
                    productForm: 'WHOLE_BEAN',
                    packageCount: 30,
                    availableWeightKg: 30.0,
                },
            ]);
            const res = await service.getFinishedGoodsAvailability({
                productForm: 'WHOLE_BEAN',
                originId: 'orig-yirg',
                roastLevel: client_1.RoastLevel.MEDIUM,
                packageSizeId: 'size-1kg',
                quantity: 50,
            });
            expect(res.totalAvailablePackages).toBe(30);
            expect(res.isShortage).toBe(true);
            expect(res.shortageQuantity).toBe(20);
            expect(res.availabilityStatus).toBe('PARTIALLY_AVAILABLE');
        });
    });
    describe('submitForApproval()', () => {
        it('should transition DRAFT order to PENDING_APPROVAL and notify managers', async () => {
            mockPrismaService.order.findUnique.mockResolvedValueOnce({
                id: 'ord-1',
                orderNo: 'ORD-2026-0001',
                status: client_1.OrderStatus.DRAFT,
                totalAmount: 46000,
                order_line_items: [{ id: 'line-1' }],
            });
            mockPrismaService.order.update.mockResolvedValueOnce({
                id: 'ord-1',
                orderNo: 'ORD-2026-0001',
                status: client_1.OrderStatus.PENDING_APPROVAL,
            });
            const updated = await service.submitForApproval('ord-1', 'sales-1');
            expect(updated.status).toBe(client_1.OrderStatus.PENDING_APPROVAL);
        });
    });
    describe('approve() - Manager Review & Finished Goods Reservation', () => {
        it('should approve order, record manager ID, and atomically reserve finished goods via FIFO', async () => {
            const mockOrder = {
                id: 'ord-1',
                orderNo: 'ORD-2026-0001',
                status: client_1.OrderStatus.PENDING_APPROVAL,
                totalAmount: 46000,
                order_line_items: [
                    {
                        id: 'line-1',
                        productForm: 'WHOLE_BEAN',
                        originId: 'orig-yirg',
                        roastLevel: client_1.RoastLevel.MEDIUM,
                        packageSizeId: 'size-1kg',
                        quantity: 20,
                        weightKg: 20.0,
                    },
                ],
            };
            mockPrismaService.order.findUnique.mockResolvedValueOnce(mockOrder);
            mockPrismaService.inventoryLot.findMany.mockResolvedValueOnce([
                {
                    id: 'lot-fg-1',
                    lotNo: 'PKG-2026-0001',
                    availableWeightKg: 15.0,
                    packageCount: 15,
                    totalWeightKg: 15.0,
                },
                {
                    id: 'lot-fg-2',
                    lotNo: 'PKG-2026-0002',
                    availableWeightKg: 10.0,
                    packageCount: 10,
                    totalWeightKg: 10.0,
                },
            ]);
            mockPrismaService.inventoryLot.updateMany.mockResolvedValue({ count: 1 });
            mockPrismaService.inventoryReservation.create.mockResolvedValue({ id: 'res-1' });
            mockPrismaService.order.update.mockImplementation((args) => ({
                ...mockOrder,
                ...args.data,
            }));
            const res = await service.approve('ord-1', 'mgr-1', { autoReserve: true, notes: 'Approved for VIP hotel client' });
            expect(res.approvedById).toBe('mgr-1');
            expect(res.status).toBe(client_1.OrderStatus.CONFIRMED);
            expect(mockPrismaService.inventoryLot.updateMany).toHaveBeenCalledTimes(2);
            expect(mockPrismaService.inventoryReservation.create).toHaveBeenCalledTimes(2);
        });
    });
    describe('reject() - Manager Rejection with Mandatory Reason', () => {
        it('should reject order and record mandatory rejection reason', async () => {
            mockPrismaService.order.findUnique.mockResolvedValueOnce({
                id: 'ord-1',
                orderNo: 'ORD-2026-0001',
                status: client_1.OrderStatus.PENDING_APPROVAL,
                createdById: 'sales-1',
                totalAmount: 100000,
            });
            mockPrismaService.order.update.mockImplementation((args) => ({
                id: 'ord-1',
                ...args.data,
            }));
            const res = await service.reject('ord-1', 'mgr-1', { reason: 'Customer has 90-day overdue invoices.' });
            expect(res.status).toBe(client_1.OrderStatus.REJECTED);
            expect(res.rejectedById).toBe('mgr-1');
            expect(res.rejectionReason).toBe('Customer has 90-day overdue invoices.');
        });
        it('should reject if rejection reason is missing or too short', async () => {
            mockPrismaService.order.findUnique.mockResolvedValueOnce({
                id: 'ord-1',
                status: client_1.OrderStatus.PENDING_APPROVAL,
            });
            await expect(service.reject('ord-1', 'mgr-1', { reason: 'No' })).rejects.toThrow(/valid rejection reason .* is mandatory/i);
        });
    });
    describe('cancel() - Reservation Release', () => {
        it('should cancel order and safely release active inventory reservations', async () => {
            mockPrismaService.order.findUnique.mockResolvedValueOnce({
                id: 'ord-1',
                orderNo: 'ORD-2026-0001',
                status: client_1.OrderStatus.CONFIRMED,
            });
            mockPrismaService.inventoryReservation.findMany.mockResolvedValueOnce([
                { id: 'res-1', lotId: 'lot-fg-1', quantityKg: 15.0, status: 'ACTIVE' },
                { id: 'res-2', lotId: 'lot-fg-2', quantityKg: 5.0, status: 'ACTIVE' },
            ]);
            mockPrismaService.inventoryLot.update.mockResolvedValue({});
            mockPrismaService.inventoryReservation.update.mockResolvedValue({});
            mockPrismaService.order.update.mockResolvedValue({ id: 'ord-1', status: client_1.OrderStatus.CANCELLED });
            const res = await service.cancel('ord-1', 'user-1', 'Customer cancelled event');
            expect(res.status).toBe(client_1.OrderStatus.CANCELLED);
            expect(mockPrismaService.inventoryLot.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 'lot-fg-1' },
                data: { availableWeightKg: { increment: 15.0 }, reservedWeightKg: { decrement: 15.0 } },
            }));
        });
    });
});
//# sourceMappingURL=orders.service.spec.js.map