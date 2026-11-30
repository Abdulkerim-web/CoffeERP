import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';

describe('ExpensesController RBAC Metadata', () => {
  it('restricts create and resubmit strictly to ACCOUNTANT', () => {
    const createRoles = Reflect.getMetadata(ROLES_KEY, ExpensesController.prototype.create);
    const resubmitRoles = Reflect.getMetadata(ROLES_KEY, ExpensesController.prototype.resubmit);
    expect(createRoles).toEqual([UserRole.ACCOUNTANT]);
    expect(resubmitRoles).toEqual([UserRole.ACCOUNTANT]);
  });

  it('restricts approve and reject to GENERAL_MANAGER and OPERATIONS_MANAGER', () => {
    const approveRoles = Reflect.getMetadata(ROLES_KEY, ExpensesController.prototype.approve);
    const rejectRoles = Reflect.getMetadata(ROLES_KEY, ExpensesController.prototype.reject);
    expect(approveRoles).toEqual([UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER]);
    expect(rejectRoles).toEqual([UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER]);
  });
});

describe('ExpensesService', () => {
  let service: ExpensesService;
  let prismaMock: any;
  let notificationsMock: any;

  const baseExpense = {
    id: 'exp-1',
    expenseNo: 'EXP-2026-0001',
    categoryId: 'cat-1',
    description: 'Office printer paper',
    amount: 500,
    currency: 'ETB',
    expenseDate: new Date('2026-11-29T00:00:00Z'),
    paymentMethod: 'BANK_TRANSFER',
    bankAccountId: 'bank-cbe',
    bankTxRef: 'REF-001',
    receiptUrl: '/api/uploads/expenses/receipt-1.png',
    notes: 'Monthly stationery',
    status: 'PENDING',
    submittedById: 'acc-1',
    approvedById: null,
    approvedAt: null,
    rejectionReason: null,
    paidAt: null,
    expense_categories: { id: 'cat-1', name: 'Office Supplies' },
    users_expense_records_submittedByIdTousers: { id: 'acc-1', name: 'Abebe Accountant' },
  };

  beforeEach(() => {
    prismaMock = {
      $transaction: jest.fn(async (cb: any) => cb(prismaMock)),
      expenseRecord: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ ...baseExpense }),
        findUnique: jest.fn().mockResolvedValue({ ...baseExpense }),
        update: jest.fn().mockResolvedValue({ ...baseExpense }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      expenseCategory: {
        findUnique: jest.fn().mockResolvedValue({ id: 'cat-1', name: 'Office Supplies', isActive: true }),
      },
      bankAccount: {
        findUnique: jest.fn().mockResolvedValue({ id: 'bank-cbe', accountName: 'CBE', balance: 100000, isActive: true }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      bankTransaction: {
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'btx-1', transactionNo: 'BTX-2026-0001' }),
      },
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'notif-1' }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };

    notificationsMock = {
      notifyManagersActionRequired: jest.fn().mockResolvedValue(undefined),
      resolveActionableNotifications: jest.fn().mockResolvedValue(undefined),
    };

    service = new ExpensesService(prismaMock, notificationsMock);
  });

  it('creates an expense as PENDING and notifies managers', async () => {
    prismaMock.expenseRecord.findUnique.mockResolvedValueOnce(null);
    const result = await service.create(
      {
        categoryId: 'cat-1',
        description: 'Office printer paper',
        amount: 500,
        expenseDate: '2026-11-29',
        currency: 'ETB',
        paymentMethod: 'BANK_TRANSFER',
        bankAccountId: 'bank-cbe',
      } as any,
      'acc-1',
    );

    expect(result.status).toBe('PENDING');
    expect(prismaMock.expenseRecord.create).toHaveBeenCalled();
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'CREATE', entityType: 'ExpenseRecord' }),
      }),
    );
    expect(notificationsMock.notifyManagersActionRequired).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: 'ExpenseRecord',
        entityId: 'exp-1',
      }),
    );
  });

  it('blocks self-approval with ForbiddenException', async () => {
    await expect(service.approve('exp-1', 'acc-1')).rejects.toThrow(ForbiddenException);
  });

  it('approves a PENDING expense without debiting bank balance and notifies Accountant', async () => {
    prismaMock.expenseRecord.findUnique
      .mockResolvedValueOnce({ ...baseExpense, status: 'PENDING', submittedById: 'acc-1' })
      .mockResolvedValueOnce({ ...baseExpense, status: 'APPROVED', approvedById: 'mgr-1' });

    const res = await service.approve('exp-1', 'mgr-1');

    expect(res?.status).toBe('APPROVED');
    expect(prismaMock.bankAccount.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.bankTransaction.create).not.toHaveBeenCalled();
    expect(notificationsMock.resolveActionableNotifications).toHaveBeenCalledWith(
      'ExpenseRecord',
      'exp-1',
      prismaMock,
    );
    expect(prismaMock.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'acc-1',
        }),
      }),
    );
  });

  it('blocks duplicate approval when atomic updateMany returns 0', async () => {
    prismaMock.expenseRecord.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.approve('exp-1', 'mgr-1')).rejects.toThrow(ConflictException);
  });

  it('requires a meaningful rejection reason (>= 5 chars)', async () => {
    await expect(service.reject('exp-1', 'mgr-1', 'no')).rejects.toThrow(BadRequestException);
  });

  it('rejects a PENDING expense with reason and notifies Accountant', async () => {
    prismaMock.expenseRecord.findUnique
      .mockResolvedValueOnce({ ...baseExpense, status: 'PENDING', submittedById: 'acc-1' })
      .mockResolvedValueOnce({ ...baseExpense, status: 'REJECTED', rejectionReason: 'Missing VAT receipt' });

    const res = await service.reject('exp-1', 'mgr-1', 'Missing VAT receipt');

    expect(res?.status).toBe('REJECTED');
    expect(notificationsMock.resolveActionableNotifications).toHaveBeenCalledWith(
      'ExpenseRecord',
      'exp-1',
      prismaMock,
    );
    expect(prismaMock.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'acc-1',
        }),
      }),
    );
  });

  it('allows Accountant to resubmit a REJECTED expense back to PENDING', async () => {
    prismaMock.expenseRecord.findUnique
      .mockResolvedValueOnce({ ...baseExpense, status: 'REJECTED', submittedById: 'acc-1' });
    prismaMock.expenseRecord.update.mockResolvedValueOnce({
      ...baseExpense,
      status: 'PENDING',
      rejectionReason: null,
    });

    const res = await service.resubmit(
      'exp-1',
      {
        categoryId: 'cat-1',
        description: 'Office printer paper (with VAT receipt)',
        amount: 500,
        expenseDate: '2026-11-29',
      } as any,
      'acc-1',
    );

    expect(res.status).toBe('PENDING');
    expect(notificationsMock.notifyManagersActionRequired).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: 'ExpenseRecord',
        entityId: 'exp-1',
      }),
    );
  });

  it('disburses an APPROVED unpaid expense atomically and blocks duplicate payment', async () => {
    prismaMock.expenseRecord.findUnique
      .mockResolvedValueOnce({ ...baseExpense, status: 'APPROVED', paidAt: null });
    prismaMock.expenseRecord.update.mockResolvedValueOnce({
      ...baseExpense,
      status: 'APPROVED',
      paidAt: new Date(),
    });

    const res = await service.markPaid('exp-1', { bankAccountId: 'bank-cbe' }, 'acc-1');
    expect(res?.paidAt).toBeTruthy();
    expect(prismaMock.bankAccount.updateMany).toHaveBeenCalled();
    expect(prismaMock.bankTransaction.create).toHaveBeenCalled();

    prismaMock.expenseRecord.findUnique.mockResolvedValueOnce({
      ...baseExpense,
      status: 'APPROVED',
      paidAt: new Date(),
    });
    await expect(service.markPaid('exp-1', { bankAccountId: 'bank-cbe' }, 'acc-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
