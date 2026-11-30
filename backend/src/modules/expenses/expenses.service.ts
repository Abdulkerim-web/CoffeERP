import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { Prisma, NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async getCategories() {
    const cats = await this.prisma.expenseCategory.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    if (cats.length === 0) {
      const defaults = ['Rent', 'Utilities', 'Transport', 'Maintenance', 'Supplies', 'Equipment', 'Salaries', 'Marketing', 'Professional Services', 'Other'];
      await this.prisma.expenseCategory.createMany({ data: defaults.map((name) => ({ name })), skipDuplicates: true });
      return this.prisma.expenseCategory.findMany({ orderBy: { name: 'asc' } });
    }
    return cats;
  }

  async create(dto: CreateExpenseDto, submittedById: string) {
    const category = await this.prisma.expenseCategory.findUnique({ where: { id: dto.categoryId } });
    if (!category || !category.isActive) {
      throw new BadRequestException('Selected expense category is invalid.');
    }

    if (dto.bankAccountId) {
      const bank = await this.prisma.bankAccount.findUnique({ where: { id: dto.bankAccountId } });
      if (!bank || !bank.isActive) {
        throw new BadRequestException('Selected company bank account is invalid or inactive.');
      }
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const count = await tx.expenseRecord.count();
      let seq = count + 1;
      const yr = new Date().getFullYear();
      let expenseNo = `EXP-${yr}-${String(seq).padStart(4, '0')}`;
      while (await tx.expenseRecord.findUnique({ where: { expenseNo } })) {
        seq++;
        expenseNo = `EXP-${yr}-${String(seq).padStart(4, '0')}`;
      }

      const exp = await tx.expenseRecord.create({
        data: {
          expenseNo,
          submittedById,
          categoryId: dto.categoryId,
          description: dto.description.trim(),
          amount: Number(dto.amount),
          currency: dto.currency || 'ETB',
          expenseDate: new Date(dto.expenseDate),
          paymentMethod: dto.paymentMethod || 'BANK_TRANSFER',
          bankAccountId: dto.bankAccountId || null,
          bankTxRef: dto.bankTxRef?.trim() || null,
          receiptUrl: dto.receiptUrl || null,
          notes: dto.notes?.trim() || null,
          status: 'PENDING',
        },
        include: {
          expense_categories: true,
          bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
          users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: submittedById,
          action: 'CREATE',
          entityType: 'ExpenseRecord',
          entityId: exp.id,
          entityNo: exp.expenseNo,
          newValues: {
            category: exp.expense_categories.name,
            amount: exp.amount,
            status: 'PENDING',
          },
        },
      });

      return exp;
    }, { maxWait: 15000, timeout: 30000 });

    await this.notificationsService?.notifyManagersActionRequired({
      type: 'APPROVAL',
      category: 'FINANCE',
      dedupeKey: `expense-approval-${created.id}`,
      title: `Expense Approval Required — ${created.expenseNo}`,
      message: `${created.users_expense_records_submittedByIdTousers?.name || 'Accountant'} submitted ${created.expenseNo} (${created.expense_categories?.name || 'Expense'}: ${created.description}) for ETB ${Number(created.amount).toLocaleString()}.`,
      entityType: 'ExpenseRecord',
      entityId: created.id,
    });

    return created;
  }

  async findAll(query: PaginationDto) {
    const page = Math.max(1, Number((query as any).page) || 1);
    const limit = Math.min(100, Math.max(1, Number((query as any).limit) || 50));
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.expenseRecord.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          expense_categories: true,
          bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
          users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
          users_expense_records_approvedByIdTousers: { select: { id: true, name: true } },
        },
      }),
      this.prisma.expenseRecord.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async approve(id: string, approvedById: string) {
    const updated = await this.prisma.$transaction(
      async (tx) => {
        const exp = await tx.expenseRecord.findUnique({
          where: { id },
          include: { expense_categories: true },
        });
        if (!exp) throw new NotFoundException('Expense not found.');
        if (exp.submittedById === approvedById) {
          throw new ForbiddenException('You cannot approve an expense you submitted.');
        }
        if (exp.status !== 'PENDING') {
          throw new BadRequestException(`Expense ${exp.expenseNo} has already been ${exp.status.toLowerCase()}.`);
        }

        const claim = await tx.expenseRecord.updateMany({
          where: { id, status: 'PENDING' },
          data: { status: 'APPROVED', approvedById, approvedAt: new Date(), rejectionReason: null },
        });
        if (claim.count === 0) {
          throw new ConflictException('Expense has already been actioned.');
        }

        await tx.auditLog.create({
          data: {
            userId: approvedById,
            action: 'APPROVE',
            entityType: 'ExpenseRecord',
            entityId: exp.id,
            entityNo: exp.expenseNo,
            oldValues: { status: 'PENDING' },
            newValues: { status: 'APPROVED' },
          },
        });

        await this.notificationsService?.resolveActionableNotifications('ExpenseRecord', exp.id, tx);

        await tx.notification.create({
          data: {
            userId: exp.submittedById,
            type: NotificationType.APPROVAL,
            title: `Expense Approved — ${exp.expenseNo}`,
            message: `Your expense ${exp.expenseNo} (${exp.expense_categories?.name || 'Expense'} · ETB ${Number(exp.amount).toLocaleString()}) was approved by Manager and is ready for disbursement.`,
            entityType: 'ExpenseRecord',
            entityId: exp.id,
          },
        });

        return tx.expenseRecord.findUnique({
          where: { id },
          include: {
            expense_categories: true,
            bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
            users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
            users_expense_records_approvedByIdTousers: { select: { id: true, name: true } },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 },
    );

    return updated;
  }

  async reject(id: string, approvedById: string, reason: string) {
    if (!reason || reason.trim().length < 5) {
      throw new BadRequestException('A rejection reason (at least 5 characters) is mandatory.');
    }

    return this.prisma.$transaction(
      async (tx) => {
        const exp = await tx.expenseRecord.findUnique({
          where: { id },
          include: { expense_categories: true },
        });
        if (!exp) throw new NotFoundException('Expense not found.');
        if (exp.submittedById === approvedById) {
          throw new ForbiddenException('You cannot reject an expense you submitted.');
        }
        if (exp.status !== 'PENDING') {
          throw new BadRequestException(`Expense ${exp.expenseNo} has already been ${exp.status.toLowerCase()}.`);
        }

        const claim = await tx.expenseRecord.updateMany({
          where: { id, status: 'PENDING' },
          data: {
            status: 'REJECTED',
            approvedById,
            approvedAt: new Date(),
            rejectionReason: reason.trim(),
          },
        });
        if (claim.count === 0) {
          throw new ConflictException('Expense has already been actioned.');
        }

        await tx.auditLog.create({
          data: {
            userId: approvedById,
            action: 'REJECT',
            entityType: 'ExpenseRecord',
            entityId: exp.id,
            entityNo: exp.expenseNo,
            oldValues: { status: 'PENDING' },
            newValues: { status: 'REJECTED', reason: reason.trim() },
          },
        });

        await this.notificationsService?.resolveActionableNotifications('ExpenseRecord', exp.id, tx);

        await tx.notification.create({
          data: {
            userId: exp.submittedById,
            type: NotificationType.APPROVAL,
            title: `Expense Rejected — ${exp.expenseNo}`,
            message: `Your expense ${exp.expenseNo} (ETB ${Number(exp.amount).toLocaleString()}) was rejected: ${reason.trim()}`,
            entityType: 'ExpenseRecord',
            entityId: exp.id,
          },
        });

        return tx.expenseRecord.findUnique({
          where: { id },
          include: {
            expense_categories: true,
            bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
            users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
            users_expense_records_approvedByIdTousers: { select: { id: true, name: true } },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 },
    );
  }

  async resubmit(id: string, dto: CreateExpenseDto, accountantId: string) {
    const existing = await this.prisma.expenseRecord.findUnique({
      where: { id },
      include: { users_expense_records_submittedByIdTousers: { select: { name: true } } },
    });
    if (!existing) throw new NotFoundException('Expense not found.');
    if (existing.submittedById !== accountantId) {
      throw new ForbiddenException('You can only correct and resubmit expenses you registered.');
    }
    if (existing.status !== 'REJECTED') {
      throw new BadRequestException('Only rejected expenses can be corrected and resubmitted.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const exp = await tx.expenseRecord.update({
        where: { id },
        data: {
          categoryId: dto.categoryId,
          description: dto.description.trim(),
          amount: Number(dto.amount),
          currency: dto.currency || existing.currency,
          expenseDate: new Date(dto.expenseDate),
          paymentMethod: dto.paymentMethod || existing.paymentMethod,
          bankAccountId: dto.bankAccountId || null,
          bankTxRef: dto.bankTxRef?.trim() || null,
          ...(dto.receiptUrl ? { receiptUrl: dto.receiptUrl } : {}),
          notes: dto.notes?.trim() || null,
          status: 'PENDING',
          approvedById: null,
          approvedAt: null,
          rejectionReason: null,
        },
        include: {
          expense_categories: true,
          bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
          users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: accountantId,
          action: 'UPDATE',
          entityType: 'ExpenseRecord',
          entityId: exp.id,
          entityNo: exp.expenseNo,
          oldValues: { status: 'REJECTED' },
          newValues: { status: 'PENDING', amount: exp.amount },
          notes: 'Corrected and resubmitted by Accountant',
        },
      });

      return exp;
    }, { maxWait: 15000, timeout: 30000 });

    await this.notificationsService?.notifyManagersActionRequired({
      type: 'APPROVAL',
      category: 'FINANCE',
      dedupeKey: `expense-approval-${updated.id}`,
      title: `Expense Resubmitted for Approval — ${updated.expenseNo}`,
      message: `${updated.users_expense_records_submittedByIdTousers?.name || 'Accountant'} corrected and resubmitted ${updated.expenseNo} (${updated.expense_categories?.name || 'Expense'}) for ETB ${Number(updated.amount).toLocaleString()}.`,
      entityType: 'ExpenseRecord',
      entityId: updated.id,
    });

    return updated;
  }

  async markPaid(
    id: string,
    dto?: { bankAccountId?: string; paymentMethod?: string; reference?: string },
    userId?: string,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const exp = await tx.expenseRecord.findUnique({
          where: { id },
          include: { expense_categories: true },
        });
        if (!exp) throw new NotFoundException('Expense not found.');
        if (exp.status !== 'APPROVED') throw new BadRequestException('Expense must be approved before marking paid.');
        if (exp.paidAt) throw new BadRequestException('Expense is already marked as paid.');

        const claim = await tx.expenseRecord.updateMany({
          where: { id, status: 'APPROVED', paidAt: null },
          data: { paidAt: new Date() },
        });
        if (claim.count === 0) {
          throw new ConflictException('Expense payment was already processed.');
        }

        const targetBankId = dto?.bankAccountId || exp.bankAccountId || undefined;
        let bankTxId: string | null = null;

        if (targetBankId) {
          const bankAccount = await tx.bankAccount.findUnique({ where: { id: targetBankId } });
          if (!bankAccount || !bankAccount.isActive) {
            throw new BadRequestException('Selected bank account is invalid or inactive.');
          }

          const debited = await tx.bankAccount.updateMany({
            where: { id: targetBankId, isActive: true, balance: { gte: exp.amount } },
            data: { balance: { decrement: exp.amount } },
          });
          if (debited.count === 0) {
            throw new BadRequestException(
              `Insufficient funds in bank account ${bankAccount.accountName}. Available: ETB ${bankAccount.balance.toLocaleString()}, Required: ETB ${exp.amount.toLocaleString()}.`,
            );
          }

          const updatedBank = await tx.bankAccount.findUnique({ where: { id: targetBankId } });
          const newBalance = Number((updatedBank?.balance ?? 0).toFixed(2));

          const countTx = await tx.bankTransaction.count();
          const currentYear = new Date().getFullYear();
          let nextTxNum = countTx + 1;
          let transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
          while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
            nextTxNum++;
            transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
          }

          const bankTx = await tx.bankTransaction.create({
            data: {
              transactionNo,
              bankAccountId: targetBankId,
              type: 'WITHDRAWAL',
              amount: exp.amount,
              balanceAfter: newBalance,
              description: `Expense payout: ${exp.description} (${exp.expense_categories.name})`,
              reference: dto?.reference || exp.bankTxRef || exp.expenseNo,
              transactionDate: new Date(),
              recordedById: userId || exp.submittedById,
            },
          });
          bankTxId = bankTx.id;
        }

        await tx.auditLog.create({
          data: {
            userId: userId || exp.submittedById,
            action: 'UPDATE',
            entityType: 'ExpenseDisbursement',
            entityId: exp.id,
            entityNo: exp.expenseNo,
            newValues: { paidAt: new Date(), bankAccountId: targetBankId || null, bankTxId },
          },
        });

        return tx.expenseRecord.update({
          where: { id },
          data: {
            bankAccountId: targetBankId || null,
            paymentMethod: dto?.paymentMethod || exp.paymentMethod || 'BANK_TRANSFER',
            bankTxRef: bankTxId || dto?.reference || exp.bankTxRef || null,
          },
          include: {
            expense_categories: true,
            bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 },
    );
  }

  async getSummary(month: number, year: number) {
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);
    const expenses = await this.prisma.expenseRecord.findMany({
      where: { expenseDate: { gte: start, lte: end }, status: 'APPROVED' },
      include: { expense_categories: { select: { name: true } } },
    });
    const byCategory = expenses.reduce<Record<string, number>>((acc, e) => {
      const cat = e.expense_categories.name;
      acc[cat] = (acc[cat] ?? 0) + e.amount;
      return acc;
    }, {});
    return { total: expenses.reduce((s, e) => s + e.amount, 0), byCategory, count: expenses.length };
  }
}
