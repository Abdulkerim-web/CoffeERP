"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const fulfillment_service_1 = require("./fulfillment.service");
const client_1 = require("@prisma/client");
describe('FulfillmentService End-to-End Lifecycle', () => {
    let service;
    let mockPrisma;
    beforeEach(() => {
        mockPrisma = {
            order: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
            orderFulfillment: {
                findUnique: jest.fn(),
                create: jest.fn(),
                update: jest.fn(),
                updateMany: jest.fn(),
                count: jest.fn().mockResolvedValue(0),
            },
            fulfillmentRevision: { create: jest.fn() },
            inventoryLot: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
            inventoryReservation: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn(), update: jest.fn() },
            inventoryLedger: { create: jest.fn() },
            deliveryRecord: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), count: jest.fn().mockResolvedValue(0) },
            handoverDiscrepancy: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), count: jest.fn().mockResolvedValue(0) },
            customerPaymentSubmission: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]), create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), count: jest.fn().mockResolvedValue(0) },
            customerReceivable: { findUnique: jest.fn(), update: jest.fn(), create: jest.fn(), count: jest.fn().mockResolvedValue(0) },
            bankAccount: { findUnique: jest.fn(), update: jest.fn() },
            bankTransaction: { findUnique: jest.fn(), create: jest.fn(), count: jest.fn().mockResolvedValue(0) },
            paymentTransaction: { findUnique: jest.fn(), create: jest.fn(), count: jest.fn().mockResolvedValue(0) },
            auditLog: { create: jest.fn() },
            user: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), findFirst: jest.fn() },
            notification: { create: jest.fn(), createMany: jest.fn(), findFirst: jest.fn().mockResolvedValue(null), updateMany: jest.fn() },
            $transaction: jest.fn(async (cb) => cb(mockPrisma)),
        };
        service = new fulfillment_service_1.FulfillmentService(mockPrisma);
    });
    it('routes all-RAW orders directly to GREEN_DIRECT + AWAITING_PREPARATION', async () => {
        mockPrisma.order.findUnique.mockResolvedValue({
            id: 'ord-1',
            orderNo: 'ORD-2026-001',
            status: 'CONFIRMED',
            customers: { name: 'Cafe A' },
            fulfillment: null,
            order_line_items: [{ productForm: 'RAW', weightKg: 100 }],
        });
        mockPrisma.orderFulfillment.findUnique.mockResolvedValue(null);
        mockPrisma.orderFulfillment.create.mockResolvedValue({
            id: 'ful-1',
            pathType: client_1.FulfillmentPathType.GREEN_DIRECT,
            status: client_1.FulfillmentStatus.AWAITING_PREPARATION,
        });
        const res = await service.ensureFulfillmentForOrder(mockPrisma, 'ord-1');
        expect(res.pathType).toBe(client_1.FulfillmentPathType.GREEN_DIRECT);
        expect(res.status).toBe(client_1.FulfillmentStatus.AWAITING_PREPARATION);
    });
    it('blocks Storekeeper from overwriting a SUBMITTED_FOR_REVIEW preparation', async () => {
        mockPrisma.orderFulfillment.findUnique.mockResolvedValue({
            id: 'ful-1',
            status: client_1.FulfillmentStatus.SUBMITTED_FOR_REVIEW,
            order: { order_line_items: [], inventory_reservations: [] },
            revisions: [],
            discrepancies: [],
        });
        await expect(service.submitPreparation('ful-1', 'sk-1', {
            preparedQtyKg: 100,
            netWeightKg: 100,
            bagCount: 2,
            lotAllocations: [{ lotId: 'lot-1', quantityKg: 100 }],
        })).rejects.toThrow(common_1.BadRequestException);
    });
    it('blocks Manager from self-approving their own Storekeeper preparation', async () => {
        mockPrisma.orderFulfillment.findUnique.mockResolvedValue({
            id: 'ful-1',
            status: client_1.FulfillmentStatus.SUBMITTED_FOR_REVIEW,
            storekeeperId: 'user-1',
            order: { order_line_items: [], inventory_reservations: [] },
            revisions: [],
            discrepancies: [],
        });
        await expect(service.reviewPreparation('ful-1', 'user-1', { decision: 'APPROVE' })).rejects.toThrow(common_1.ForbiddenException);
    });
    it('creates HandoverDiscrepancy and blocks delivery start when Driver weight differs (100 vs 98 kg)', async () => {
        mockPrisma.deliveryRecord.findUnique.mockResolvedValueOnce({
            id: 'del-1',
            deliveryNo: 'DEL-2026-0001',
            orderId: 'ord-1',
            fulfillmentId: 'ful-1',
            driverId: 'drv-1',
            status: 'ASSIGNED',
            handoverStatus: client_1.HandoverStatus.PENDING,
            declaredWeightKg: 100,
            orders: { orderNo: 'ORD-2026-001', customers: { name: 'Cafe A' } },
            fulfillment: { storekeeperId: 'sk-1', netWeightKg: 100 },
        });
        mockPrisma.deliveryRecord.update.mockResolvedValue({ id: 'del-1', handoverStatus: client_1.HandoverStatus.DISPUTED });
        mockPrisma.handoverDiscrepancy.create.mockResolvedValue({
            id: 'disc-1',
            declaredWeightKg: 100,
            receivedWeightKg: 98,
            differenceKg: -2,
            status: client_1.DiscrepancyStatus.OPEN,
        });
        const handoverRes = await service.confirmHandover('del-1', 'drv-1', { receivedWeightKg: 98, notes: '1 bag light' });
        expect(handoverRes.match).toBe(false);
        expect(handoverRes.discrepancy?.differenceKg).toBe(-2);
        mockPrisma.deliveryRecord.findUnique.mockResolvedValueOnce({
            id: 'del-1',
            driverId: 'drv-1',
            status: 'ASSIGNED',
            handoverStatus: client_1.HandoverStatus.DISPUTED,
            orders: { status: 'CONFIRMED' },
            handover_discrepancies: [{ id: 'disc-1', status: client_1.DiscrepancyStatus.OPEN }],
        });
        await expect(service.startDelivery('del-1', 'drv-1')).rejects.toThrow(common_1.BadRequestException);
    });
    it('blocks POD submission without signature or signed document', async () => {
        mockPrisma.deliveryRecord.findUnique.mockResolvedValue({
            id: 'del-1',
            driverId: 'drv-1',
            status: 'OUT_FOR_DELIVERY',
            orders: { customers: { portal_users: [] } },
        });
        await expect(service.submitPod('del-1', 'drv-1', { recipientName: 'Abebe' })).rejects.toThrow(common_1.BadRequestException);
    });
    it('prevents balance mutation on Customer payment receipt submission and Manager approval, and posts atomically in Finance', async () => {
        mockPrisma.user.findUnique.mockResolvedValue({ id: 'cust-u1', role: 'CUSTOMER', portal_customer_id: 'cust-1' });
        mockPrisma.order.findFirst.mockResolvedValue({
            id: 'ord-1',
            orderNo: 'ORD-2026-001',
            customerId: 'cust-1',
            totalAmount: 15000,
            customers: { name: 'Cafe A' },
            delivery_records: { customerAcceptanceStatus: client_1.CustomerAcceptanceStatus.ACCEPTED },
            customer_receivables: { id: 'rec-1', balance: 15000 },
        });
        mockPrisma.customerPaymentSubmission.create.mockResolvedValue({
            id: 'sub-1',
            submissionNo: 'CPS-2026-0001',
            status: client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW,
        });
        const sub = await service.customerSubmitPaymentReceipt('ord-1', 'cust-u1', { amount: 15000, paymentMethod: 'BANK_TRANSFER', paymentDate: '2026-11-29' }, '/api/uploads/fulfillment/receipt.png');
        expect(sub.status).toBe(client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW);
        expect(mockPrisma.bankAccount.update).not.toHaveBeenCalled();
        expect(mockPrisma.customerReceivable.update).not.toHaveBeenCalled();
        mockPrisma.customerPaymentSubmission.updateMany.mockResolvedValue({ count: 1 });
        mockPrisma.customerPaymentSubmission.findUnique.mockResolvedValue({
            id: 'sub-1',
            submissionNo: 'CPS-2026-0001',
            customerId: 'cust-1',
            orderId: 'ord-1',
            submittedAmount: 15000,
            paymentMethod: 'BANK_TRANSFER',
            paymentDate: new Date(),
            bankReference: 'CBE-999',
            customer: { name: 'Cafe A', portal_users: [] },
            order: { orderNo: 'ORD-2026-001', totalAmount: 15000, fulfillment: { id: 'ful-1' } },
            receivable: { id: 'rec-1', invoiceNo: 'INV-2026-0001', totalAmount: 15000, paidAmount: 0, balance: 15000 },
        });
        mockPrisma.bankAccount.findUnique.mockResolvedValue({ id: 'bank-1', isActive: true, balance: 1000000 });
        mockPrisma.bankTransaction.create.mockResolvedValue({ id: 'btx-1', transactionNo: 'BTX-2026-0001' });
        mockPrisma.paymentTransaction.create.mockResolvedValue({ id: 'pay-1', paymentNo: 'PAY-2026-0001' });
        const posted = await service.managerReviewPaymentSubmission('sub-1', 'mgr-1', {
            decision: 'APPROVE',
            bankAccountId: 'bank-1',
        });
        expect(posted.paymentTransaction.paymentNo).toBe('PAY-2026-0001');
        expect(posted.bankBalanceAfter).toBe(1015000);
        expect(posted.receivableBalanceAfter).toBe(0);
        expect(mockPrisma.bankAccount.update).toHaveBeenCalledWith({
            where: { id: 'bank-1' },
            data: { balance: 1015000 },
        });
        expect(mockPrisma.customerReceivable.update).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 'rec-1' },
            data: expect.objectContaining({ paidAmount: 15000, balance: 0 }),
        }));
        expect(mockPrisma.notification.updateMany).toHaveBeenCalled();
        mockPrisma.customerPaymentSubmission.updateMany.mockResolvedValueOnce({ count: 0 });
        await expect(service.managerReviewPaymentSubmission('sub-1', 'mgr-1', {
            decision: 'APPROVE',
            bankAccountId: 'bank-1',
        })).rejects.toThrow(common_1.ConflictException);
    });
    it('reconciles a stale APPROVED_FOR_FINANCE submission on an already-PAID invoice without creating bank transactions', async () => {
        mockPrisma.customerPaymentSubmission.findUnique.mockResolvedValue({
            id: 'sub-stale',
            submissionNo: 'CPS-2026-0001',
            orderId: 'ord-1',
            status: client_1.PaymentSubmissionStatus.APPROVED_FOR_FINANCE,
            paymentTransactionId: null,
            reviewedById: 'mgr-1',
            reviewedAt: new Date(),
            receivable: { id: 'rec-1', invoiceNo: 'INV-2026-0001', balance: 0, status: 'PAID' },
            order: { id: 'ord-1', orderNo: 'ORD-2026-0001' },
        });
        mockPrisma.paymentTransaction.findFirst = jest.fn().mockResolvedValue({ paymentNo: 'PAY-2026-0001' });
        mockPrisma.customerPaymentSubmission.update.mockResolvedValue({
            id: 'sub-stale',
            status: client_1.PaymentSubmissionStatus.REJECTED,
            paymentTransactionId: null,
        });
        const res = await service.reconcileStalePaymentSubmission('sub-stale', 'mgr-1');
        expect(res.status).toBe(client_1.PaymentSubmissionStatus.REJECTED);
        expect(res.paymentTransactionId).toBeNull();
        expect(mockPrisma.bankTransaction.create).not.toHaveBeenCalled();
        expect(mockPrisma.bankAccount.update).not.toHaveBeenCalled();
        expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
    });
});
//# sourceMappingURL=fulfillment.service.spec.js.map