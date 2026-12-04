import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { OrderStatus, PaymentStatus, UserRole } from '@prisma/client';
import * as crypto from 'crypto';
import { ChapaService } from './chapa.service';

describe('ChapaService', () => {
  const originalFetch = global.fetch;

  const createMockConfig = (values: Record<string, string>) => ({
    get: jest.fn((key: string, defaultValue?: string) => values[key] ?? defaultValue),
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
    $transaction: jest.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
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
    const unconfigured = new ChapaService(
      mockPrisma as never,
      createMockConfig({}) as never,
    );
    expect(unconfigured.getConfigStatus()).toMatchObject({
      configured: false,
      mode: 'UNCONFIGURED',
    });

    const v1Sandbox = new ChapaService(
      mockPrisma as never,
      createMockConfig({ CHAPA_SECRET_KEY: 'CHASECK_TEST-sandbox-123' }) as never,
    );
    expect(v1Sandbox.getConfigStatus()).toMatchObject({
      configured: true,
      mode: 'SANDBOX',
      apiVersion: 'v1',
    });

    const v2Sandbox = new ChapaService(
      mockPrisma as never,
      createMockConfig({ CHAPA_SECRET_KEY: 'CHAPA_TEST_PRIVATE_12345' }) as never,
    );
    expect(v2Sandbox.getConfigStatus()).toMatchObject({
      configured: true,
      mode: 'SANDBOX',
      apiVersion: 'v2',
      isPublicKeyMistake: false,
    });

    const v2PubMistake = new ChapaService(
      mockPrisma as never,
      createMockConfig({ CHAPA_SECRET_KEY: 'CHAPA_TEST_PUB_12345' }) as never,
    );
    expect(v2PubMistake.getConfigStatus()).toMatchObject({
      configured: false,
      mode: 'SANDBOX',
      isPublicKeyMistake: true,
    });

    const live = new ChapaService(
      mockPrisma as never,
      createMockConfig({
        CHAPA_SECRET_KEY: 'CHAPA_LIVE_PRIVATE_123',
        CHAPA_WEBHOOK_SECRET: 'hook-secret',
      }) as never,
    );
    expect(live.getConfigStatus()).toMatchObject({
      configured: true,
      mode: 'LIVE',
      apiVersion: 'v2',
      webhookConfigured: true,
    });
  });

  it('calls Chapa v2 /payments/hosted with minor units (santim) and Idempotency-Key for CHAPA_TEST_ private keys', async () => {
    const service = new ChapaService(
      mockPrisma as never,
      createMockConfig({ CHAPA_SECRET_KEY: 'CHAPA_TEST_PRIVATE_KEY_ABC' }) as never,
    );
    mockPrisma.order.findUnique.mockResolvedValue({
      id: 'ord-2',
      orderNo: 'ORD-2026-0020',
      customerId: 'cust-1',
      status: OrderStatus.APPROVED,
      totalAmount: 250.5,
      currency: 'ETB',
      customers: { id: 'cust-1', name: 'Addis Roasters', email: 'buyer@addis.et', phone: '0911223344', portal_users: [] },
      customer_receivables: null,
    });
    mockPrisma.chapaTransaction.create.mockResolvedValue({ id: 'chapa-2', txRef: 'FLV-TEST' });
    mockPrisma.chapaTransaction.update.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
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
    }) as unknown as typeof fetch;

    const res = await service.initializeCheckout(
      { orderId: 'ord-2' },
      { id: 'user-gm', role: UserRole.GENERAL_MANAGER },
    );

    expect(res.checkoutUrl).toBe('https://checkout.chapa.co/checkout/payment/test123');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.chapa.global/v2/payments/hosted',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer CHAPA_TEST_PRIVATE_KEY_ABC',
          'Idempotency-Key': expect.any(String),
        }),
      }),
    );
    const [, initOpts] = (global.fetch as jest.Mock).mock.calls[0];
    const parsedBody = JSON.parse(initOpts.body);
    expect(parsedBody.amount).toBe(25050);
    expect(parsedBody.merchant_reference.length).toBeLessThanOrEqual(20);
  });

  it('blocks a customer from initializing Chapa checkout for another customer order (IDOR guard)', async () => {
    const service = new ChapaService(
      mockPrisma as never,
      createMockConfig({ CHAPA_SECRET_KEY: 'CHASECK_TEST-123' }) as never,
    );
    mockPrisma.order.findUnique.mockResolvedValue({
      id: 'ord-1',
      orderNo: 'ORD-2026-0001',
      customerId: 'cust-B',
      status: OrderStatus.APPROVED,
      totalAmount: 5000,
      customers: { id: 'cust-B', name: 'Other Coffee' },
      customer_receivables: null,
    });
    mockPrisma.user.findUnique.mockResolvedValue({ portal_customer_id: 'cust-A' });

    await expect(
      service.initializeCheckout(
        { orderId: 'ord-1' },
        { id: 'user-a', role: UserRole.CUSTOMER },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects webhooks with invalid HMAC signatures', async () => {
    const service = new ChapaService(
      mockPrisma as never,
      createMockConfig({
        CHAPA_SECRET_KEY: 'CHASECK_TEST-123',
        CHAPA_WEBHOOK_SECRET: 'super-secret-webhook',
      }) as never,
    );

    const raw = Buffer.from(JSON.stringify({ tx_ref: 'FLV-ORD-1' }), 'utf8');
    await expect(
      service.handleWebhook(
        raw,
        { tx_ref: 'FLV-ORD-1' },
        { 'chapa-signature': 'deadbeef0000' },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('verifies valid webhook HMAC, settles payment once atomically, and preserves pre-delivery order workflow status', async () => {
    const webhookSecret = 'super-secret-webhook';
    const service = new ChapaService(
      mockPrisma as never,
      createMockConfig({
        CHAPA_SECRET_KEY: 'CHASECK_TEST-123',
        CHAPA_WEBHOOK_SECRET: webhookSecret,
      }) as never,
      mockNotifications as never,
      mockCommissions as never,
    );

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
    }) as unknown as typeof fetch;

    mockTx.chapaTransaction.updateMany.mockResolvedValue({ count: 1 });
    mockTx.chapaTransaction.findUnique.mockResolvedValue({
      id: 'chapa-1',
      txRef,
      customerId: 'cust-1',
      orderId: 'ord-10',
      amount: 12000,
      environment: 'SANDBOX',
      initiatedByUserId: 'user-cust-1',
      order: { id: 'ord-10', orderNo: 'ORD-2026-0010', status: OrderStatus.IN_PRODUCTION, totalAmount: 12000 },
      customer: { id: 'cust-1', name: 'Selam Cafe', paymentTermsDays: 30 },
    });
    mockTx.customerReceivable.findUnique.mockResolvedValue(null);
    mockTx.customerReceivable.create.mockResolvedValue({
      id: 'rec-10',
      invoiceNo: 'INV-2026-0001',
      totalAmount: 12000,
      paidAmount: 0,
      balance: 12000,
      status: PaymentStatus.UNPAID,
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
      data: { paidAmount: 12000, balance: 0, status: PaymentStatus.PAID },
    });
    // Pre-delivery order keeps IN_PRODUCTION status so roasting/delivery continue uninterrupted
    expect(mockTx.order.update).not.toHaveBeenCalled();
    expect(mockCommissions.accrueCommissionForPaymentTx).toHaveBeenCalledTimes(1);
  });
});

