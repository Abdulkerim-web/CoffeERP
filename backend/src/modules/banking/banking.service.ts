import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NOTIFICATION_THRESHOLDS } from '../notifications/notification-thresholds.config';

@Injectable()
export class BankingService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async getAccounts() {
    return this.prisma.bankAccount.findMany({ where: { isActive: true }, orderBy: { bankName: 'asc' } });
  }

  async createAccount(data: any) {
    return this.prisma.bankAccount.create({ data });
  }

  async getTransactions(accountId: string | undefined, query: PaginationDto) {
    const page = Math.max(1, Number((query as any).page) || 1);
    const limit = Math.max(1, Number((query as any).limit) || 20);
    const skip = (page - 1) * limit;
    const where: any = accountId ? { bankAccountId: accountId } : {};
    const [data, total] = await Promise.all([
      this.prisma.bankTransaction.findMany({
        where, skip, take: limit, orderBy: { transactionDate: 'desc' },
        include: { bank_accounts: { select: { bankName: true, accountName: true } } },
      }),
      this.prisma.bankTransaction.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async addTransaction(data: any, recordedById: string) {
    const amount = Number(data?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Transaction amount must be greater than zero.');
    }

    const rawType = String(data?.type || '').toUpperCase();
    const isCredit = rawType === 'DEPOSIT' || rawType === 'CREDIT';
    const isDebit = rawType === 'WITHDRAWAL' || rawType === 'DEBIT';
    if (!isCredit && !isDebit) {
      throw new BadRequestException('Invalid transaction type. Use DEPOSIT/CREDIT or WITHDRAWAL/DEBIT.');
    }
    const canonicalType = isCredit ? 'DEPOSIT' : 'WITHDRAWAL';

    return this.prisma.$transaction(
      async (tx) => {
        const account = await tx.bankAccount.findUnique({ where: { id: data.bankAccountId } });
        if (!account || !account.isActive) {
          throw new NotFoundException('Active bank account not found.');
        }

        if (isCredit) {
          await tx.bankAccount.update({
            where: { id: account.id },
            data: { balance: { increment: amount } },
          });
        } else {
          const debited = await tx.bankAccount.updateMany({
            where: { id: account.id, isActive: true, balance: { gte: amount } },
            data: { balance: { decrement: amount } },
          });
          if (debited.count === 0) {
            throw new BadRequestException('Insufficient balance in selected bank account.');
          }
        }

        const updatedAccount = await tx.bankAccount.findUnique({ where: { id: account.id } });
        const newBalance = Number((updatedAccount?.balance ?? 0).toFixed(2));

        const count = await tx.bankTransaction.count();
        const currentYear = new Date().getFullYear();
        let nextNum = count + 1;
        let transactionNo = `BTX-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
          nextNum++;
          transactionNo = `BTX-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        }

        const txRecord = await tx.bankTransaction.create({
          data: {
            transactionNo,
            bankAccountId: account.id,
            type: canonicalType,
            amount,
            balanceAfter: newBalance,
            description: data.description ?? '',
            reference: data.reference,
            transactionDate: data.transactionDate ? new Date(data.transactionDate) : new Date(),
            recordedById,
          },
        });

        const lowBankThreshold = NOTIFICATION_THRESHOLDS.LOW_BANK_BALANCE_ETB;
        const largeTxThreshold = NOTIFICATION_THRESHOLDS.SIGNIFICANT_BANK_TX_ETB;

        if (isCredit && newBalance >= lowBankThreshold && Number(account.balance) < lowBankThreshold) {
          await this.notificationsService?.resolveActionableNotifications('BankAccount', account.id, tx);
        }

        if (isDebit && newBalance < lowBankThreshold && Number(account.balance) >= lowBankThreshold) {
          await this.notificationsService?.notifyManagersEvent(
            {
              type: 'PAYMENT',
              priority: 'HIGH',
              actionRequired: true,
              category: 'FINANCE',
              dedupeKey: `low-bank-balance-${account.id}`,
              title: `Low Bank Balance Alert — ${account.bankName}`,
              message: `${account.bankName} (${account.accountName}) balance dropped to ETB ${newBalance.toLocaleString()} after withdrawal ${transactionNo}.`,
              entityType: 'BankAccount',
              entityId: account.id,
            },
            tx,
          );
        } else if (amount >= largeTxThreshold) {
          await this.notificationsService?.notifyManagersEvent(
            {
              type: 'PAYMENT',
              priority: 'MEDIUM',
              actionRequired: false,
              category: 'FINANCE',
              dedupeKey: `large-bank-tx-${txRecord.id}`,
              title: `Significant Bank ${isCredit ? 'Deposit' : 'Withdrawal'} — ${transactionNo}`,
              message: `${canonicalType} of ETB ${amount.toLocaleString()} recorded on ${account.bankName} (${account.accountName}). New balance: ETB ${newBalance.toLocaleString()}.`,
              entityType: 'BankAccount',
              entityId: account.id,
            },
            tx,
          );
        }

        return txRecord;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 },
    );
  }

  async getSummary() {
    const accounts = await this.prisma.bankAccount.findMany({ where: { isActive: true } });
    const totalBalance = accounts.reduce((s: number, a: any) => s + a.balance, 0);
    const recentTxns = await this.prisma.bankTransaction.findMany({
      take: 10, orderBy: { transactionDate: 'desc' },
      include: { bank_accounts: { select: { bankName: true } } },
    });
    return { totalBalance, totalAccounts: accounts.length, accounts, recentTransactions: recentTxns };
  }
}