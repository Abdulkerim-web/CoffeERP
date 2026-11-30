import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SupplierPortalService } from '../supplier-portal/supplier-portal.service';
import { SupplierPaymentStatus } from '@prisma/client';

describe('SupplierPortalService Payment Confirmation & Dispute', () => {
  let service: SupplierPortalService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      supplier: { findUnique: jest.fn() },
      supplierPayment: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn() },
      user: { findMany: jest.fn().mockResolvedValue([]) },
      notification: { createMany: jest.fn() },
      $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
    };
    service = new SupplierPortalService(mockPrisma);
  });

  it('allows supplier to confirm receipt without mutating payable or bank balances', async () => {
    mockPrisma.supplier.findUnique.mockResolvedValue({ id: 'sup-1', name: 'jimma cooperatives' });
    mockPrisma.supplierPayment.findFirst.mockResolvedValue({
      id: 'sp-1',
      paymentNo: 'SPAY-2026-0001',
      supplierId: 'sup-1',
      amount: 75000,
      status: SupplierPaymentStatus.NOTIFICATION_SENT,
    });
    mockPrisma.supplierPayment.update.mockResolvedValue({
      id: 'sp-1',
      status: SupplierPaymentStatus.SUPPLIER_CONFIRMED,
    });

    const result = await service.confirmPaymentReceipt('user-sup-1', 'sp-1', 'Received in CBE');
    expect(result.status).toBe(SupplierPaymentStatus.SUPPLIER_CONFIRMED);
    expect(mockPrisma.supplierPayment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sp-1' },
        data: expect.objectContaining({
          status: SupplierPaymentStatus.SUPPLIER_CONFIRMED,
          supplierNotes: 'Received in CBE',
        }),
      }),
    );
    expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('blocks supplier from confirming another supplier payment', async () => {
    mockPrisma.supplier.findUnique.mockResolvedValue({ id: 'sup-1', name: 'jimma cooperatives' });
    mockPrisma.supplierPayment.findFirst.mockResolvedValue(null);

    await expect(service.confirmPaymentReceipt('user-sup-1', 'sp-2')).rejects.toThrow(NotFoundException);
  });

  it('requires a discrepancy reason when reporting a dispute', async () => {
    mockPrisma.supplier.findUnique.mockResolvedValue({ id: 'sup-1', name: 'jimma cooperatives' });
    mockPrisma.supplierPayment.findFirst.mockResolvedValue({
      id: 'sp-1',
      supplierId: 'sup-1',
      status: SupplierPaymentStatus.NOTIFICATION_SENT,
    });

    await expect(service.disputePayment('user-sup-1', 'sp-1', '   ')).rejects.toThrow(BadRequestException);
  });
});
