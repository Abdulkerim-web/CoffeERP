import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class BankingService {
  constructor(private readonly prisma: PrismaService) {}

  async getAccounts() {
    return this.prisma.bankAccount.findMany({ where: { isActive: true }, orderBy: { bankName: 'asc' } });
  }

  async createAccount(data: any) {
    return this.prisma.bankAccount.create({ data });
  }

  async getTransactions(accountId: string | undefined, query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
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
    const account = await this.prisma.bankAccount.findUnique({ where: { id: data.bankAccountId } });
    if (!account) throw new NotFoundException('Bank account not found');

    const count = await this.prisma.bankTransaction.count();
    const currentYear = new Date().getFullYear();
    let nextNum = count + 1;
    let transactionNo = `BTX-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    while (await this.prisma.bankTransaction.findUnique({ where: { transactionNo } })) {
      nextNum++;
      transactionNo = `BTX-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    }
    const isCredit = data.type === 'DEPOSIT';
    const newBalance = isCredit ? account.balance + data.amount : account.balance - data.amount;

    if (!isCredit && newBalance < 0) throw new BadRequestException('Insufficient balance');

    const [txn] = await this.prisma.$transaction([
      this.prisma.bankTransaction.create({
        data: {
          transactionNo,
          bankAccountId: data.bankAccountId,
          type: data.type,
          amount: data.amount,
          balanceAfter: newBalance,
          description: data.description ?? '',
          reference: data.reference,
          transactionDate: data.transactionDate ? new Date(data.transactionDate) : new Date(),
          recordedById,
        },
      }),
      this.prisma.bankAccount.update({ where: { id: data.bankAccountId }, data: { balance: newBalance } }),
    ]);
    return txn;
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