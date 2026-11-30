"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const client_1 = require("@prisma/client");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const fulfillment_controller_1 = require("./fulfillment.controller");
const fulfillment_service_1 = require("./fulfillment.service");
describe('Fulfillment & Delivery Driver Assignment', () => {
    let service;
    let dbDeliveries;
    let dbNotifications;
    let dbFulfillments;
    const mockOrder = {
        id: 'ord-haset-0008',
        orderNo: 'ORD-2026-0008',
        isUrgent: false,
        deliveryDate: new Date('2026-12-01T00:00:00Z'),
        deliveryAddress: 'Bole, Addis Ababa',
        customers: { id: 'cust-1', name: 'Haset', contactPerson: 'Haset', address: 'Bole, Addis Ababa' },
    };
    beforeEach(() => {
        dbDeliveries = [];
        dbNotifications = [];
        dbFulfillments = [
            {
                id: 'ful-1',
                orderId: mockOrder.id,
                status: client_1.FulfillmentStatus.PREPARATION_APPROVED,
                storekeeperId: 'sk-1',
                netWeightKg: 100,
                preparedQtyKg: 100,
                orderedQtyKg: 100,
                order: mockOrder,
                delivery: null,
            },
        ];
        const mockPrisma = {
            orderFulfillment: {
                findUnique: jest.fn(({ where }) => {
                    const f = dbFulfillments.find((x) => x.id === where.id || x.orderId === where.orderId);
                    if (!f)
                        return Promise.resolve(null);
                    const del = dbDeliveries.find((d) => d.fulfillmentId === f.id || d.orderId === f.orderId) || null;
                    return Promise.resolve({ ...f, delivery: del });
                }),
                update: jest.fn(({ where, data }) => {
                    const idx = dbFulfillments.findIndex((x) => x.id === where.id);
                    dbFulfillments[idx] = { ...dbFulfillments[idx], ...data };
                    return Promise.resolve(dbFulfillments[idx]);
                }),
            },
            user: {
                findFirst: jest.fn(({ where }) => {
                    if (where.id === 'drv-1')
                        return Promise.resolve({ id: 'drv-1', name: 'Dawit Driver', role: client_1.UserRole.DELIVERY_DRIVER, status: 'ACTIVE' });
                    if (where.id === 'drv-2')
                        return Promise.resolve({ id: 'drv-2', name: 'Abebe Driver', role: client_1.UserRole.DELIVERY_DRIVER, status: 'ACTIVE' });
                    return Promise.resolve(null);
                }),
                findUnique: jest.fn(({ where }) => Promise.resolve({ id: where.id, name: 'Ops Manager' })),
            },
            deliveryRecord: {
                findUnique: jest.fn(({ where }) => {
                    const d = dbDeliveries.find((x) => (where.orderId && x.orderId === where.orderId) || (where.deliveryNo && x.deliveryNo === where.deliveryNo));
                    return Promise.resolve(d || null);
                }),
                findFirst: jest.fn(() => Promise.resolve(dbDeliveries[0] ? { deliveryNo: dbDeliveries[0].deliveryNo } : null)),
                create: jest.fn(({ data }) => {
                    const row = { id: `del-${dbDeliveries.length + 1}`, ...data };
                    dbDeliveries.push(row);
                    return Promise.resolve(row);
                }),
                update: jest.fn(({ where, data }) => {
                    const idx = dbDeliveries.findIndex((x) => x.id === where.id);
                    dbDeliveries[idx] = { ...dbDeliveries[idx], ...data };
                    return Promise.resolve(dbDeliveries[idx]);
                }),
            },
            auditLog: { create: jest.fn(() => Promise.resolve({})) },
            notification: {
                findFirst: jest.fn(({ where }) => Promise.resolve(dbNotifications.find((n) => n.userId === where.userId && n.dedupeKey === where.dedupeKey && n.isRead === where.isRead) || null)),
                create: jest.fn(({ data }) => {
                    const row = { id: `notif-${dbNotifications.length + 1}`, isRead: false, ...data };
                    dbNotifications.push(row);
                    return Promise.resolve(row);
                }),
                updateMany: jest.fn(({ where, data }) => {
                    for (const n of dbNotifications) {
                        if (n.userId === where.userId && n.entityId === where.entityId) {
                            Object.assign(n, data);
                        }
                    }
                    return Promise.resolve({ count: 1 });
                }),
            },
            $transaction: jest.fn((cb) => cb(mockPrisma)),
        };
        service = new fulfillment_service_1.FulfillmentService(mockPrisma);
    });
    it('rejects out-of-range scheduledDate (e.g. year 20226) cleanly with 400 BadRequestException instead of Prisma 500', async () => {
        await expect(service.assignDriver('ful-1', 'mgr-1', {
            driverId: 'drv-1',
            scheduledDate: '20226-11-30',
        })).rejects.toThrow(common_1.BadRequestException);
        expect(dbDeliveries).toHaveLength(0);
    });
    it('assigns driver atomically, creates deduplicated driver notification, handles idempotent retry, and supports reassignment', async () => {
        const res1 = await service.assignDriver('ful-1', 'mgr-1', {
            driverId: 'drv-1',
            vehicleNo: 'AA-3-44210',
            scheduledDate: '2026-12-01',
        });
        expect(res1.driverId).toBe('drv-1');
        expect(res1.status).toBe('ASSIGNED');
        expect(dbFulfillments[0].status).toBe(client_1.FulfillmentStatus.DRIVER_ASSIGNED);
        expect(dbNotifications.filter((n) => n.userId === 'drv-1')).toHaveLength(1);
        expect(dbNotifications[0].entityType).toBe('DeliveryRecord');
        const retry = await service.assignDriver('ful-1', 'mgr-1', {
            driverId: 'drv-1',
            scheduledDate: '2026-12-01',
        });
        expect(retry.alreadyAssigned).toBe(true);
        expect(dbDeliveries).toHaveLength(1);
        expect(dbNotifications.filter((n) => n.userId === 'drv-1')).toHaveLength(1);
        await expect(service.assignDriver('ful-1', 'mgr-1', { driverId: 'drv-2' })).rejects.toThrow(common_1.ConflictException);
        const reassigned = await service.reassignDriver('ful-1', 'mgr-1', { driverId: 'drv-2', vehicleNo: 'AA-9-11111' });
        expect(reassigned.driverId).toBe('drv-2');
        expect(dbNotifications.filter((n) => n.userId === 'drv-2')).toHaveLength(1);
    });
    it('enforces manager-only RBAC on assignDriver and reassignDriver', () => {
        const reflector = new core_1.Reflector();
        expect(reflector.get(roles_decorator_1.ROLES_KEY, fulfillment_controller_1.FulfillmentController.prototype.assignDriver)).toEqual([
            client_1.UserRole.GENERAL_MANAGER,
            client_1.UserRole.OPERATIONS_MANAGER,
        ]);
        expect(reflector.get(roles_decorator_1.ROLES_KEY, fulfillment_controller_1.FulfillmentController.prototype.reassignDriver)).toEqual([
            client_1.UserRole.GENERAL_MANAGER,
            client_1.UserRole.OPERATIONS_MANAGER,
        ]);
    });
});
//# sourceMappingURL=fulfillment-delivery-assignment.spec.js.map