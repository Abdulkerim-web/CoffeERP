"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const customers_service_1 = require("./customers.service");
const prisma_service_1 = require("../../prisma/prisma.service");
describe('CustomersService - Production Unit Tests', () => {
    let service;
    let mockPrismaService;
    beforeEach(async () => {
        mockPrismaService = {
            customer: {
                findUnique: jest.fn(),
                findFirst: jest.fn(),
                findMany: jest.fn(),
                create: jest.fn(),
                update: jest.fn(),
                count: jest.fn(),
            },
            order: {
                findMany: jest.fn(),
            },
            customerReceivable: {
                findMany: jest.fn(),
            },
        };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                customers_service_1.CustomersService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(customers_service_1.CustomersService);
    });
    describe('create()', () => {
        it('should reject duplicate customer by phone or name', async () => {
            mockPrismaService.customer.findFirst.mockResolvedValueOnce({
                id: 'cust-1',
                name: 'Addis Grand Cafe',
                customerId: 'CUST-001',
                phone: '+251911223344',
            });
            await expect(service.create({
                name: 'Addis Grand Cafe',
                phone: '+251911223344',
            })).rejects.toThrow(/already exists/i);
        });
        it('should create customer with sequential collision-free customerId', async () => {
            mockPrismaService.customer.findFirst
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({ customerId: 'CUST-042' });
            mockPrismaService.customer.findUnique.mockResolvedValueOnce(null);
            mockPrismaService.customer.create.mockImplementation((args) => ({
                id: 'cust-new',
                ...args.data,
            }));
            const res = await service.create({
                name: 'Sheraton Addis Hotel',
                phone: '+251911998877',
                contactPerson: 'Solomon Tadesse',
                businessType: 'HOTEL',
                creditStatus: 'GOOD_STANDING',
                paymentTermsDays: 30,
            });
            expect(res.customerId).toBe('CUST-043');
            expect(res.name).toBe('Sheraton Addis Hotel');
            expect(res.contactPerson).toBe('Solomon Tadesse');
        });
    });
    describe('getCustomerOrders()', () => {
        it('should return complete order history for customer', async () => {
            mockPrismaService.customer.findUnique.mockResolvedValueOnce({
                id: 'cust-1',
                name: 'Sheraton Addis',
            });
            mockPrismaService.order.findMany.mockResolvedValueOnce([
                {
                    id: 'ord-1',
                    orderNo: 'ORD-2026-0001',
                    totalAmount: 46000,
                    status: 'CONFIRMED',
                    order_line_items: [
                        {
                            productForm: 'WHOLE_BEAN',
                            quantity: 50,
                            coffee_origins: { name: 'Yirgacheffe' },
                        },
                    ],
                },
            ]);
            const orders = await service.getCustomerOrders('cust-1');
            expect(orders.length).toBe(1);
            expect(orders[0].orderNo).toBe('ORD-2026-0001');
        });
    });
});
//# sourceMappingURL=customers.service.spec.js.map