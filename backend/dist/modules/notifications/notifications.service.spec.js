"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const notifications_service_1 = require("./notifications.service");
describe('NotificationsService', () => {
    let service;
    let prismaMock;
    beforeEach(() => {
        prismaMock = {
            notification: {
                findMany: jest.fn().mockResolvedValue([]),
                count: jest.fn().mockResolvedValue(0),
                groupBy: jest.fn().mockResolvedValue([]),
                updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                findFirst: jest.fn().mockResolvedValue(null),
                create: jest.fn().mockResolvedValue({ id: 'notif-1' }),
                deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            user: {
                findMany: jest.fn().mockResolvedValue([
                    { id: 'gm-1' },
                    { id: 'ops-1' },
                ]),
            },
        };
        service = new notifications_service_1.NotificationsService(prismaMock);
    });
    it('scopes markRead and markUnread strictly to the authenticated userId', async () => {
        prismaMock.notification.findFirst.mockResolvedValue({ id: 'n-1', userId: 'u-1', isRead: true });
        await service.markRead('n-1', 'u-1');
        expect(prismaMock.notification.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'n-1', userId: 'u-1' } }));
        await service.markUnread('n-1', 'u-1');
        expect(prismaMock.notification.updateMany).toHaveBeenCalledWith({
            where: { id: 'n-1', userId: 'u-1' },
            data: { isRead: false, readAt: null },
        });
    });
    it('filters findMyNotifications by userId, priority, actionRequired, isRead, and search', async () => {
        await service.findMyNotifications('gm-1', {
            page: 1,
            limit: 20,
            priority: 'CRITICAL',
            actionRequired: 'true',
            isRead: 'false',
            search: 'delivery',
        });
        expect(prismaMock.notification.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: expect.objectContaining({
                userId: 'gm-1',
                priority: 'CRITICAL',
                actionRequired: true,
                isRead: false,
                OR: expect.any(Array),
            }),
        }));
    });
    it('targets all active managers and deduplicates by dedupeKey', async () => {
        prismaMock.notification.findFirst
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({ id: 'existing-unread' });
        await service.notifyManagersEvent({
            type: 'DELIVERY',
            priority: 'CRITICAL',
            actionRequired: true,
            category: 'DELIVERY',
            dedupeKey: 'delivery-failed-del-1',
            title: 'Delivery Failed — DEL-2026-0001',
            message: 'Customer unreachable',
            entityType: 'DeliveryRecord',
            entityId: 'del-1',
        });
        expect(prismaMock.notification.create).toHaveBeenCalledTimes(1);
        expect(prismaMock.notification.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                userId: 'gm-1',
                priority: 'CRITICAL',
                actionRequired: true,
                category: 'DELIVERY',
                dedupeKey: 'delivery-failed-del-1',
            }),
        });
    });
    it('resolves unread actionable notifications for an entity', async () => {
        await service.resolveActionableNotifications('ExpenseRecord', 'exp-1');
        expect(prismaMock.notification.updateMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { entityType: 'ExpenseRecord', entityId: 'exp-1', isRead: false },
        }));
    });
    it('swallows P2002 unique constraint race safely on concurrent identical events', async () => {
        prismaMock.notification.findFirst.mockResolvedValue(null);
        prismaMock.notification.create.mockRejectedValue({ code: 'P2002' });
        await expect(service.notifyManagersEvent({
            type: 'ORDER',
            priority: 'HIGH',
            actionRequired: true,
            category: 'ORDERS',
            dedupeKey: 'order-approval-ord-race',
            title: 'Order Approval Required',
            message: 'Concurrent race test',
            entityType: 'Order',
            entityId: 'ord-race',
        })).resolves.toBeUndefined();
    });
});
//# sourceMappingURL=notifications.service.spec.js.map