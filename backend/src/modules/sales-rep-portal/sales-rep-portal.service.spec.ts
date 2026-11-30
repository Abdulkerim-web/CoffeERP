import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SalesRepPortalService } from './sales-rep-portal.service';

describe('SalesRepPortalService', () => {
  it('rejects access when user has no linked SalesRepresentative record', async () => {
    const mockPrisma: any = {
      salesRepresentative: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new SalesRepPortalService(mockPrisma, { getCommissionRateBps: jest.fn() } as any);
    await expect(service.getDashboard('unlinked-user')).rejects.toThrow(ForbiddenException);
  });

  it('prevents accessing a customer outside the representative portfolio', async () => {
    const mockPrisma: any = {
      salesRepresentative: { findUnique: jest.fn().mockResolvedValue({ id: 'rep-1', repCode: 'SR-001' }) },
      customer: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new SalesRepPortalService(mockPrisma, { getCommissionRateBps: jest.fn() } as any);
    await expect(service.getMyCustomerDetail('user-1', 'other-customer-id')).rejects.toThrow(NotFoundException);
    expect(mockPrisma.customer.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'other-customer-id', salesRepresentativeId: 'rep-1' },
      }),
    );
  });

  it('prevents filtering sales by another representative customer', async () => {
    const mockPrisma: any = {
      salesRepresentative: { findUnique: jest.fn().mockResolvedValue({ id: 'rep-1', repCode: 'SR-001' }) },
      customer: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new SalesRepPortalService(mockPrisma, { getCommissionRateBps: jest.fn() } as any);
    await expect(
      service.getMySales('user-1', { customerId: 'foreign-customer' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('returns reconciled commission earnings using configured rate', async () => {
    const mockPrisma: any = {
      salesRepresentative: { findUnique: jest.fn().mockResolvedValue({ id: 'rep-1', repCode: 'SR-001' }) },
      salesCommission: {
        aggregate: jest
          .fn()
          .mockResolvedValueOnce({ _sum: { commissionAmount: '10000.00', paidAmount: '6000.00', outstandingAmount: '4000.00' } })
          .mockResolvedValueOnce({ _sum: { commissionAmount: '2500.00' } }),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      salesCommissionPayment: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const mockCommService: any = { getCommissionRateBps: jest.fn().mockResolvedValue(400) };
    const service = new SalesRepPortalService(mockPrisma, mockCommService);
    const res = await service.getMyEarnings('user-1', {});
    expect(res.summary.commissionRatePercent).toBe(4);
    expect(res.summary.totalCommissionEarned).toBe(10000);
    expect(res.summary.totalCommissionPaid).toBe(6000);
    expect(res.summary.outstandingCommission).toBe(4000);
  });
});
