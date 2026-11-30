import { BadRequestException } from '@nestjs/common';
import { CommissionStatus } from '@prisma/client';
import { SalesCommissionsService } from './sales-commissions.service';
import { calculateCommissionAmount } from './commission.constants';

describe('SalesCommissionsService', () => {
  it('calculates 4% commission accurately without floating-point drift', () => {
    expect(calculateCommissionAmount(25000)).toBe(1000);
    expect(calculateCommissionAmount(40000)).toBe(1600);
    expect(calculateCommissionAmount(60000)).toBe(2400);
    expect(calculateCommissionAmount(12345.67)).toBe(493.83);
  });

  it('does not accrue commission for a direct customer (salesRepresentativeId = null)', async () => {
    const mockTx: any = {
      customer: { findUnique: jest.fn().mockResolvedValue({ id: 'cust-1', salesRepresentativeId: null }) },
      salesCommission: { findUnique: jest.fn(), create: jest.fn() },
    };
    const service = new SalesCommissionsService({} as any);
    const res = await service.accrueCommissionForPaymentTx(mockTx, {
      id: 'pay-1',
      customerId: 'cust-1',
      receivableId: 'rec-1',
      amount: 10000,
      paymentDate: new Date(),
    });
    expect(res).toBeNull();
    expect(mockTx.salesCommission.create).not.toHaveBeenCalled();
  });

  it('is idempotent when called twice for the same paymentTransactionId', async () => {
    const existing = { id: 'com-1', commissionNo: 'COM-2026-0001' };
    const mockTx: any = {
      customer: { findUnique: jest.fn().mockResolvedValue({ id: 'cust-1', salesRepresentativeId: 'rep-1' }) },
      salesCommission: {
        findUnique: jest.fn().mockResolvedValue(existing),
        create: jest.fn(),
      },
    };
    const service = new SalesCommissionsService({} as any);
    const res = await service.accrueCommissionForPaymentTx(mockTx, {
      id: 'pay-1',
      customerId: 'cust-1',
      receivableId: 'rec-1',
      amount: 40000,
      paymentDate: new Date(),
    });
    expect(res).toBe(existing);
    expect(mockTx.salesCommission.create).not.toHaveBeenCalled();
  });

  it('accrues exactly 4% commission for attributed customer payment', async () => {
    const mockTx: any = {
      customer: { findUnique: jest.fn().mockResolvedValue({ id: 'cust-1', salesRepresentativeId: 'rep-1' }) },
      systemSetting: { findUnique: jest.fn().mockResolvedValue(null) },
      salesCommission: {
        findUnique: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'com-1', ...data })),
      },
    };
    const service = new SalesCommissionsService({} as any);
    const res: any = await service.accrueCommissionForPaymentTx(mockTx, {
      id: 'pay-1',
      customerId: 'cust-1',
      receivableId: 'rec-1',
      amount: 40000,
      paymentDate: new Date('2026-11-29T00:00:00Z'),
    });
    expect(res.commissionAmount).toBe('1600.00');
    expect(res.outstandingAmount).toBe('1600.00');
    expect(res.status).toBe(CommissionStatus.UNPAID);
  });

  it('rejects commission overpayment', async () => {
    const mockTx: any = {
      salesRepresentative: { findUnique: jest.fn().mockResolvedValue({ id: 'rep-1', repCode: 'SR-001', fullName: 'Hana' }) },
      salesCommission: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'com-1', commissionNo: 'COM-2026-0001', commissionAmount: '1000.00', paidAmount: '0.00', outstandingAmount: '1000.00', status: CommissionStatus.UNPAID },
        ]),
      },
    };
    const mockPrisma: any = {
      $transaction: jest.fn((cb) => cb(mockTx)),
    };
    const service = new SalesCommissionsService(mockPrisma);
    await expect(
      service.payCommission(
        {
          salesRepresentativeId: 'rep-1',
          totalAmount: 1500,
          paymentMethod: 'BANK_TRANSFER',
        },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
