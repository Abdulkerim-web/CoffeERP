"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto = require("crypto");
const chapa_service_1 = require("./chapa.service");
describe('ChapaService', () => {
    const originalFetch = global.fetch;
    const createMockConfig = (values) => ({
        get: jest.fn((key, defaultValue) => values[key] ?? defaultValue),
    });
    const mockTx = {
        chapaTransaction: {
            updateMany: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
        },
        customerReceivable: {
            findUnique: jest.fn(),
            count: jest.fn().mockResolvedValue(0),
            create: jest.fn(),
            update: jest.fn(),
        },
        bankAccount: {
            findFirst: jest.fn(),
            update: jest.fn(),
        },
        bankTransaction: {
            count: jest.fn().mockResolvedValue(0),
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn(),
        },
        paymentTransaction: {
            count: jest.fn().mockResolvedValue(0),
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn(),
        },
        customerPaymentSubmission: {
            updateMany: jest.fn(),
        },
        order: {
            update: jest.fn(),
        },
        orderFulfillment: {
            update: jest.fn(),
        },
        auditLog: {
            create: jest.fn(),
        },
        user: {
            findFirst: jest.fn(),
        },
    };
    const mockPrisma = {
        user: { findUnique: jest.fn() },
        order: { findUnique: jest.fn() },
        chapaTransaction: {
            create: jest.fn(),
            update: jest.fn(),
            findUnique: jest.fn(),
            findMany: jest.fn(),
            count: jest.fn(),
        },
        $transaction: jest.fn(async (cb) => cb(mockTx)),
    };
    const mockNotifications = {
        notifyRolesIdempotent: jest.fn().mockResolvedValue(undefined),
        notifyCustomerByCustomerId: jest.fn().mockResolvedValue(undefined),
    };
    const mockCommissions = {
        accrueCommissionForPaymentTx: jest.fn().mockResolvedValue(undefined),
    };
    beforeEach(() => {
        jest.clearAllMocks();
    });
    afterEach(() => {
        global.fetch = originalFetch;
    });
    it('reports UNCONFIGURED, v1/v2 SANDBOX, v1/v2 LIVE, and flags Public Key mistakes cleanly', () => {
        const unconfigured = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({}));
        expect(unconfigured.getConfigStatus()).toMatchObject({
            configured: false,
            mode: 'UNCONFIGURED',
        });
        const v1Sandbox = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({ CHAPA_SECRET_KEY: 'CHASECK_TEST-sandbox-123' }));
        expect(v1Sandbox.getConfigStatus()).toMatchObject({
            configured: true,
            mode: 'SANDBOX',
            apiVersion: 'v1',
        });
        const v2Sandbox = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({ CHAPA_SECRET_KEY: 'CHAPA_TEST_PRIVATE_12345' }));
        expect(v2Sandbox.getConfigStatus()).toMatchObject({
            configured: true,
            mode: 'SANDBOX',
            apiVersion: 'v2',
            isPublicKeyMistake: false,
        });
        const v2PubMistake = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({ CHAPA_SECRET_KEY: 'CHAPA_TEST_PUB_12345' }));
        expect(v2PubMistake.getConfigStatus()).toMatchObject({
            configured: false,
            mode: 'SANDBOX',
            isPublicKeyMistake: true,
        });
        const live = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({
            CHAPA_SECRET_KEY: 'CHAPA_LIVE_PRIVATE_123',
            CHAPA_WEBHOOK_SECRET: 'hook-secret',
        }));
        expect(live.getConfigStatus()).toMatchObject({
            configured: true,
            mode: 'LIVE',
            apiVersion: 'v2',
            webhookConfigured: true,
        });
    });
    it('calls Chapa v2 /payments/hosted with minor units (santim) and Idempotency-Key for CHAPA_TEST_ private keys', async () => {
        const service = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({ CHAPA_SECRET_KEY: 'CHAPA_TEST_PRIVATE_KEY_ABC' }));
        mockPrisma.order.findUnique.mockResolvedValue({
            id: 'ord-2',
            orderNo: 'ORD-2026-0020',
            customerId: 'cust-1',
            status: client_1.OrderStatus.APPROVED,
            totalAmount: 250.5,
            currency: 'ETB',
            customers: { id: 'cust-1', name: 'Addis Roasters', email: 'buyer@addis.et', phone: '0911223344', portal_users: [] },
            customer_receivables: null,
        });
        mockPrisma.chapaTransaction.create.mockResolvedValue({ id: 'chapa-2', txRef: 'FLV-TEST' });
        mockPrisma.chapaTransaction.update.mockImplementation(async ({ data }) => ({
            id: 'chapa-2',
            txRef: 'FLV-TEST',
            amount: 250.5,
            currency: 'ETB',
            ...data,
        }));
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                status: 'success',
                data: { checkout_url: 'https://checkout.chapa.co/checkout/payment/test123' },
            }),
        });
        const res = await service.initializeCheckout({ orderId: 'ord-2' }, { id: 'user-gm', role: client_1.UserRole.GENERAL_MANAGER });
        expect(res.checkoutUrl).toBe('https://checkout.chapa.co/checkout/payment/test123');
        expect(global.fetch).toHaveBeenCalledWith('https://api.chapa.global/v2/payments/hosted', expect.objectContaining({
            method: 'POST',
            headers: expect.objectContaining({
                Authorization: 'Bearer CHAPA_TEST_PRIVATE_KEY_ABC',
                'Idempotency-Key': expect.any(String),
            }),
        }));
        const [, initOpts] = global.fetch.mock.calls[0];
        const parsedBody = JSON.parse(initOpts.body);
        expect(parsedBody.amount).toBe(25050);
        expect(parsedBody.merchant_reference.length).toBeLessThanOrEqual(20);
    });
    it('blocks a customer from initializing Chapa checkout for another customer order (IDOR guard)', async () => {
        const service = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({ CHAPA_SECRET_KEY: 'CHASECK_TEST-123' }));
        mockPrisma.order.findUnique.mockResolvedValue({
            id: 'ord-1',
            orderNo: 'ORD-2026-0001',
            customerId: 'cust-B',
            status: client_1.OrderStatus.APPROVED,
            totalAmount: 5000,
            customers: { id: 'cust-B', name: 'Other Coffee' },
            customer_receivables: null,
        });
        mockPrisma.user.findUnique.mockResolvedValue({ portal_customer_id: 'cust-A' });
        await expect(service.initializeCheckout({ orderId: 'ord-1' }, { id: 'user-a', role: client_1.UserRole.CUSTOMER })).rejects.toThrow(common_1.ForbiddenException);
    });
    it('rejects webhooks with invalid HMAC signatures', async () => {
        const service = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({
            CHAPA_SECRET_KEY: 'CHASECK_TEST-123',
            CHAPA_WEBHOOK_SECRET: 'super-secret-webhook',
        }));
        const raw = Buffer.from(JSON.stringify({ tx_ref: 'FLV-ORD-1' }), 'utf8');
        await expect(service.handleWebhook(raw, { tx_ref: 'FLV-ORD-1' }, { 'chapa-signature': 'deadbeef0000' })).rejects.toThrow(common_1.UnauthorizedException);
    });
    it('verifies valid webhook HMAC, settles payment once atomically, and preserves pre-delivery order workflow status', async () => {
        const webhookSecret = 'super-secret-webhook';
        const service = new chapa_service_1.ChapaService(mockPrisma, createMockConfig({
            CHAPA_SECRET_KEY: 'CHASECK_TEST-123',
            CHAPA_WEBHOOK_SECRET: webhookSecret,
        }), mockNotifications, mockCommissions);
        const txRef = 'FLV-ORD-2026-0010';
        mockPrisma.chapaTransaction.findUnique.mockResolvedValue({
            id: 'chapa-1',
            txRef,
            customerId: 'cust-1',
            orderId: 'ord-10',
            amount: 12000,
            currency: 'ETB',
            status: 'PENDING',
            settledAt: null,
            initiatedByUserId: 'user-cust-1',
        });
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                status: 'success',
                message: 'Payment details fetched successfully',
                data: {
                    tx_ref: txRef,
                    reference: 'AP829301',
                    method: 'telebirr',
                    amount: 12000,
                    currency: 'ETB',
                    status: 'success',
                },
            }),
        });
        mockTx.chapaTransaction.updateMany.mockResolvedValue({ count: 1 });
        mockTx.chapaTransaction.findUnique.mockResolvedValue({
            id: 'chapa-1',
            txRef,
            customerId: 'cust-1',
            orderId: 'ord-10',
            amount: 12000,
            environment: 'SANDBOX',
            initiatedByUserId: 'user-cust-1',
            order: { id: 'ord-10', orderNo: 'ORD-2026-0010', status: client_1.OrderStatus.IN_PRODUCTION, totalAmount: 12000 },
            customer: { id: 'cust-1', name: 'Selam Cafe', paymentTermsDays: 30 },
        });
        mockTx.customerReceivable.findUnique.mockResolvedValue(null);
        mockTx.customerReceivable.create.mockResolvedValue({
            id: 'rec-10',
            invoiceNo: 'INV-2026-0001',
            totalAmount: 12000,
            paidAmount: 0,
            balance: 12000,
            status: client_1.PaymentStatus.UNPAID,
        });
        mockTx.bankAccount.findFirst.mockResolvedValue({
            id: 'bank-1',
            accountName: 'Chapa Merchant Wallet',
            balance: 50000,
        });
        mockTx.paymentTransaction.create.mockResolvedValue({
            id: 'pay-1',
            paymentNo: 'PAY-2026-0001',
            amount: 12000,
            method: 'CHAPA_TELEBIRR',
        });
        mockTx.chapaTransaction.update.mockResolvedValue({
            id: 'chapa-1',
            txRef,
            orderId: 'ord-10',
            receivableId: 'rec-10',
            paymentTransactionId: 'pay-1',
        });
        const raw = Buffer.from(JSON.stringify({ tx_ref: txRef }), 'utf8');
        const sig = crypto.createHmac('sha256', webhookSecret).update(raw).digest('hex');
        const res = await service.handleWebhook(raw, { tx_ref: txRef }, { 'chapa-signature': sig });
        expect(res).toMatchObject({ settled: true });
        expect(mockTx.bankAccount.update).toHaveBeenCalledWith({
            where: { id: 'bank-1' },
            data: { balance: 62000 },
        });
        expect(mockTx.customerReceivable.update).toHaveBeenCalledWith({
            where: { id: 'rec-10' },
            data: { paidAmount: 12000, balance: 0, status: client_1.PaymentStatus.PAID },
        });
        expect(mockTx.order.update).not.toHaveBeenCalled();
        expect(mockCommissions.accrueCommissionForPaymentTx).toHaveBeenCalledTimes(1);
    });
});
//# sourceMappingURL=chapa.service.spec.js.map