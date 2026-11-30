"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const portal_service_1 = require("./portal.service");
describe('PortalService (Demand-Driven Roasted Ordering, Inventory & Urgent 20kg Rules)', () => {
    function buildMockPrisma(lots, opts) {
        const lineUpdates = [];
        const reservations = [];
        const orderUpdates = [];
        let createdOrderIsUrgent = false;
        const mockTx = {
            coffeeOrigin: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'orig-guji',
                    name: 'Guji',
                    portalDisplayName: 'Guji',
                    isPortalVisible: true,
                    isActive: true,
                }),
            },
            portalPriceList: {
                findFirst: jest.fn().mockResolvedValue({ id: 'p-1', pricePerKg: 1200 }),
            },
            order: {
                findFirst: jest.fn().mockResolvedValue(null),
                findUnique: jest.fn().mockResolvedValue(null),
                create: jest.fn().mockImplementation(({ data }) => {
                    createdOrderIsUrgent = Boolean(data.isUrgent);
                    return {
                        id: 'ord-1',
                        orderNo: data.orderNo,
                        status: data.status,
                        isUrgent: data.isUrgent,
                        priority: data.priority,
                        requiresProduction: false,
                        totalAmount: data.totalAmount,
                        order_line_items: data.order_line_items.create.map((li, idx) => ({
                            id: `li-${idx + 1}`,
                            ...li,
                        })),
                    };
                }),
                update: jest.fn().mockImplementation(({ data }) => {
                    orderUpdates.push(data);
                    return {
                        id: 'ord-1',
                        orderNo: 'ORD-2026-0001',
                        status: 'PENDING_APPROVAL',
                        isUrgent: createdOrderIsUrgent,
                        requiresProduction: data.requiresProduction,
                        totalAmount: 27600,
                        order_line_items: lineUpdates,
                    };
                }),
            },
            orderLineItem: {
                update: jest.fn().mockImplementation(({ where, data }) => {
                    lineUpdates.push({ id: where.id, ...data });
                    return { id: where.id, ...data };
                }),
            },
            inventoryLot: {
                findMany: jest.fn().mockResolvedValue(lots),
                updateMany: jest.fn().mockResolvedValue({ count: opts?.updateCount ?? 1 }),
            },
            inventoryReservation: {
                create: jest.fn().mockImplementation(({ data }) => {
                    reservations.push(data);
                    return { id: `res-${reservations.length}`, ...data };
                }),
            },
            auditLog: { create: jest.fn().mockResolvedValue({ id: 'aud-1' }) },
        };
        const mockPrisma = {
            user: {
                findUnique: jest.fn().mockResolvedValue({
                    id: 'u-1',
                    role: 'CUSTOMER',
                    portal_customer_id: 'cust-1',
                    portal_customer: { id: 'cust-1', portalIsActive: true, paymentTermsDays: 30, name: 'Haset Cafe' },
                }),
            },
            packageSize: { findFirst: jest.fn().mockResolvedValue({ id: 'pkg-1kg' }) },
            packingMaterial: { findMany: jest.fn().mockResolvedValue([]) },
            $transaction: jest.fn((cb) => cb(mockTx)),
        };
        return { mockPrisma, mockTx, lineUpdates, reservations, orderUpdates };
    }
    it('exposes active priced ROASTED items even at 0 finished stock, while keeping RAW gated on GREEN stock and hiding raw numbers', async () => {
        const mockPrisma = {
            coffeeOrigin: {
                findMany: jest.fn().mockResolvedValue([
                    {
                        id: 'orig-guji',
                        name: 'Guji',
                        portalDisplayName: 'Guji',
                        region: 'Oromia',
                        description: 'Floral & fruity',
                        portal_price_lists: [
                            { id: 'p-1', productCategory: 'ROASTED', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', packagingTier: 'BRANDED', pricePerKg: 1200 },
                            { id: 'p-2', productCategory: 'ROASTED', roastLevel: 'DARK', productForm: 'GROUND', packagingTier: 'BRANDED', pricePerKg: 1250 },
                            { id: 'p-3', productCategory: 'RAW', roastLevel: null, productForm: null, packagingTier: null, pricePerKg: 900 },
                        ],
                    },
                    {
                        id: 'orig-harar',
                        name: 'Harar',
                        portalDisplayName: 'Harar',
                        region: 'Oromia',
                        description: 'Bold',
                        portal_price_lists: [
                            { id: 'p-4', productCategory: 'ROASTED', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', packagingTier: 'BRANDED', pricePerKg: 1300 },
                        ],
                    },
                ]),
            },
            inventoryLot: {
                findMany: jest.fn().mockResolvedValue([
                    { originId: 'orig-guji', type: 'PACKED', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', packagingMaterialId: null, availableWeightKg: 77 },
                ]),
            },
            packingMaterial: {
                findMany: jest.fn().mockResolvedValue([]),
            },
        };
        const service = new portal_service_1.PortalService(mockPrisma, {}, {});
        const catalog = await service.getCatalog();
        expect(catalog).toHaveLength(2);
        expect(catalog[0].portal_price_lists).toHaveLength(2);
        expect(catalog[0].portal_price_lists[0].fulfillmentMode).toBe('IN_STOCK');
        expect(catalog[0].portal_price_lists[1].fulfillmentMode).toBe('PRODUCTION_REQUIRED');
        expect(catalog[1].portal_price_lists[0].fulfillmentMode).toBe('PRODUCTION_REQUIRED');
        const json = JSON.stringify(catalog);
        expect(json).not.toContain('availableKg');
        expect(json).not.toContain('inventorySummary');
        expect(json).not.toContain('77');
    });
    it('Test 1 (Zero finished inventory): accepts ROASTED order with 0 reservations and full productionRequiredKg', async () => {
        const { mockPrisma, lineUpdates, reservations, orderUpdates } = buildMockPrisma([]);
        const notifMock = {
            notifyManagersActionRequired: jest.fn().mockResolvedValue(undefined),
            notifyRolesIdempotent: jest.fn().mockResolvedValue(undefined),
        };
        const service = new portal_service_1.PortalService(mockPrisma, {}, {}, notifMock);
        const res = await service.createOrder('u-1', {
            lines: [
                { originId: 'orig-guji', productCategory: 'ROASTED', roastLevel: 'DARK', productForm: 'WHOLE_BEAN', packagingTier: 'BRANDED', quantityKg: 20 },
            ],
        });
        expect(res.status).toBe('PENDING_APPROVAL');
        expect(reservations).toHaveLength(0);
        expect(lineUpdates[0]).toEqual({ id: 'li-1', reservedFromStockKg: 0, productionRequiredKg: 20 });
        expect(orderUpdates[0].requiresProduction).toBe(true);
        expect(notifMock.notifyManagersActionRequired).toHaveBeenCalled();
    });
    it('Test 2 & 3 (Sufficient & Partial finished inventory): reserves available PACKED stock and records remainder as productionRequiredKg', async () => {
        const { mockPrisma, lineUpdates, reservations, orderUpdates } = buildMockPrisma([
            { id: 'lot-1', availableWeightKg: 12, packagingMaterialId: null },
        ]);
        const notifMock = {
            notifyManagersActionRequired: jest.fn().mockResolvedValue(undefined),
            notifyRolesIdempotent: jest.fn().mockResolvedValue(undefined),
        };
        const service = new portal_service_1.PortalService(mockPrisma, {}, {}, notifMock);
        await service.createOrder('u-1', {
            lines: [
                { originId: 'orig-guji', productCategory: 'ROASTED', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', packagingTier: 'BRANDED', quantityKg: 40 },
            ],
        });
        expect(reservations).toHaveLength(1);
        expect(reservations[0].quantityKg).toBe(12);
        expect(lineUpdates[0]).toEqual({ id: 'li-1', reservedFromStockKg: 12, productionRequiredKg: 28 });
        expect(orderUpdates[0].requiresProduction).toBe(true);
    });
    it('Test 5 & 6 (Urgent 20kg rule): accepts isUrgent=true at 20 kg with CRITICAL notification, rejects >20 kg urgent', async () => {
        const { mockPrisma, mockTx } = buildMockPrisma([]);
        const notifMock = {
            notifyManagersActionRequired: jest.fn().mockResolvedValue(undefined),
            notifyRolesIdempotent: jest.fn().mockResolvedValue(undefined),
        };
        const service = new portal_service_1.PortalService(mockPrisma, {}, {}, notifMock);
        await service.createOrder('u-1', {
            isUrgent: true,
            lines: [
                { originId: 'orig-guji', productCategory: 'ROASTED', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', packagingTier: 'BRANDED', quantityKg: 20 },
            ],
        });
        expect(mockTx.order.create).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ isUrgent: true, priority: 'URGENT' }),
        }));
        expect(notifMock.notifyManagersActionRequired).toHaveBeenCalledWith(expect.objectContaining({ priority: 'CRITICAL' }));
        await expect(service.createOrder('u-1', {
            isUrgent: true,
            lines: [
                { originId: 'orig-guji', productCategory: 'ROASTED', roastLevel: 'MEDIUM', productForm: 'WHOLE_BEAN', packagingTier: 'BRANDED', quantityKg: 21 },
            ],
        })).rejects.toThrow(common_1.BadRequestException);
    });
    it('Test 11 (RAW Green Coffee regression): rejects RAW order with friendly ConflictException when GREEN stock is insufficient', async () => {
        const { mockPrisma } = buildMockPrisma([{ id: 'lot-g1', availableWeightKg: 10, packagingMaterialId: null }]);
        const service = new portal_service_1.PortalService(mockPrisma, {}, {});
        let caught;
        try {
            await service.createOrder('u-1', {
                lines: [{ originId: 'orig-guji', productCategory: 'RAW', quantityKg: 50 }],
            });
        }
        catch (e) {
            caught = e;
        }
        expect(caught).toBeInstanceOf(common_1.ConflictException);
        expect(caught.message).not.toContain('10');
        expect(caught.message).toContain('no longer available');
    });
});
//# sourceMappingURL=portal.service.spec.js.map