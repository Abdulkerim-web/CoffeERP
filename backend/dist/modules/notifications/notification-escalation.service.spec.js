"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
jest.mock('@nestjs/schedule', () => ({
    Cron: () => () => { },
    CronExpression: { EVERY_HOUR: '0 * * * *' },
}));
const notification_escalation_service_1 = require("./notification-escalation.service");
describe('NotificationEscalationService', () => {
    let service;
    let prismaMock;
    const baseNow = new Date('2026-11-29T18:00:00Z');
    const hoursAgo = (h) => new Date(baseNow.getTime() - h * 3600000);
    beforeEach(() => {
        prismaMock = {
            user: {
                findMany: jest.fn().mockResolvedValue([{ id: 'gm-1' }]),
            },
            notification: {
                findFirst: jest.fn().mockResolvedValue(null),
                create: jest.fn().mockResolvedValue({ id: 'n-esc-1' }),
            },
            order: { findMany: jest.fn().mockResolvedValue([]) },
            expenseRecord: { findMany: jest.fn().mockResolvedValue([]) },
            purchaseRequest: { findMany: jest.fn().mockResolvedValue([]) },
            customerPaymentSubmission: { findMany: jest.fn().mockResolvedValue([]) },
            leaveRequest: { findMany: jest.fn().mockResolvedValue([]) },
            receivingRecord: { findMany: jest.fn().mockResolvedValue([]) },
            roastingBatch: { findMany: jest.fn().mockResolvedValue([]) },
            deliveryRecord: { findMany: jest.fn().mockResolvedValue([]) },
        };
        service = new notification_escalation_service_1.NotificationEscalationService(prismaMock);
    });
    it('emits 24h reminder and 48h escalation and ignores records when none are overdue', async () => {
        prismaMock.expenseRecord.findMany.mockResolvedValue([
            {
                id: 'exp-24h',
                expenseNo: 'EXP-2026-0010',
                amount: 1200,
                updatedAt: hoursAgo(26),
                expense_categories: { name: 'Utilities' },
            },
            {
                id: 'exp-48h',
                expenseNo: 'EXP-2026-0011',
                amount: 5500,
                updatedAt: hoursAgo(52),
                expense_categories: { name: 'Logistics' },
            },
        ]);
        prismaMock.deliveryRecord.findMany.mockResolvedValue([
            {
                id: 'del-overdue',
                deliveryNo: 'DEL-2026-0005',
                orderId: 'ord-5',
                orders: { orderNo: 'ORD-2026-0005' },
                pickedUpAt: hoursAgo(30),
            },
        ]);
        const res = await service.runEscalationSweep(baseNow);
        expect(res.emitted).toBe(3);
        expect(prismaMock.notification.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                dedupeKey: 'esc-expense-exp-24h-24h',
                priority: 'MEDIUM',
                actionRequired: true,
            }),
        });
        expect(prismaMock.notification.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                dedupeKey: 'esc-expense-exp-48h-48h',
                priority: 'HIGH',
                actionRequired: true,
            }),
        });
        expect(prismaMock.notification.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                dedupeKey: 'overdue-delivery-del-overdue',
                priority: 'HIGH',
                actionRequired: true,
            }),
        });
    });
    it('does not re-emit on subsequent cron runs once stage dedupeKey exists', async () => {
        prismaMock.order.findMany.mockResolvedValue([
            {
                id: 'ord-1',
                orderNo: 'ORD-2026-0001',
                totalAmount: 50000,
                updatedAt: hoursAgo(30),
                customers: { name: 'Haset Cafe' },
            },
        ]);
        prismaMock.notification.findFirst.mockResolvedValue({ id: 'already-sent' });
        const res = await service.runEscalationSweep(baseNow);
        expect(res.emitted).toBe(0);
        expect(prismaMock.notification.create).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=notification-escalation.service.spec.js.map