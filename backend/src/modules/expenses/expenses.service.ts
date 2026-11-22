import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async getCategories() {
    const cats = await this.prisma.expenseCategory.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    if (cats.length === 0) {
      const defaults = ['Rent','Utilities','Transport','Maintenance','Supplies','Equipment','Salaries','Marketing','Professional Services','Other'];
      await this.prisma.expenseCategory.createMany({ data: defaults.map(name => ({ name })), skipDuplicates: true });
      return this.prisma.expenseCategory.findMany({ orderBy: { name: 'asc' } });
    }
    return cats;
  }

  async create(dto: CreateExpenseDto, submittedById: string) {
    const count = await this.prisma.expenseRecord.count();
    const expenseNo = `EXP-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    return this.prisma.expenseRecord.create({
      data: { expenseNo, submittedById, ...dto, expenseDate: new Date(dto.expenseDate) },
      include: {
        expense_categories: true,
        users_expense_records_submittedByIdTousers: { select: { name: true } },
      },
    });
  }

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.expenseRecord.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          expense_categories: true,
          users_expense_records_submittedByIdTousers: { select: { name: true } },
          users_expense_records_approvedByIdTousers: { select: { name: true } },
        },
      }),
      this.prisma.expenseRecord.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async approve(id: string, approvedById: string) {
    const exp = await this.prisma.expenseRecord.findUnique({ where: { id } });
    if (!exp) throw new NotFoundException('Expense not found.');
    if (exp.status !== 'PENDING') throw new BadRequestException('Expense already actioned.');
    return this.prisma.expenseRecord.update({
      where: { id },
      data: { status: 'APPROVED', approvedById, approvedAt: new Date() },
    });
  }

  async reject(id: string, approvedById: string, reason: string) {
    const exp = await this.prisma.expenseRecord.findUnique({ where: { id } });
    if (!exp) throw new NotFoundException('Expense not found.');
    if (exp.status !== 'PENDING') throw new BadRequestException('Expense already actioned.');
    return this.prisma.expenseRecord.update({
      where: { id },
      data: { status: 'REJECTED', approvedById, approvedAt: new Date(), rejectionReason: reason },
    });
  }

  async markPaid(
    id: string,
    dto?: { bankAccountId?: string; paymentMethod?: string; reference?: string },
    userId?: string,
  ) {
    const exp = await this.prisma.expenseRecord.findUnique({
      where: { id },
      include: { expense_categories: true },
    });
    if (!exp) throw new NotFoundException('Expense not found.');
    if (exp.status !== 'APPROVED') throw new BadRequestException('Expense must be approved before marking paid.');
    if (exp.paidAt) throw new BadRequestException('Expense is already marked as paid.');

    return this.prisma.$transaction(async (tx) => {
      let bankTxId: string | null = null;
      if (dto?.bankAccountId) {
        const bankAccount = await tx.bankAccount.findUnique({ where: { id: dto.bankAccountId } });
        if (!bankAccount || !bankAccount.isActive) {
          throw new BadRequestException('Selected bank account is invalid or inactive.');
        }
        if (bankAccount.balance < exp.amount) {
          throw new BadRequestException(
            `Insufficient funds in bank account ${bankAccount.accountName}. Available: ETB ${bankAccount.balance.toLocaleString()}, Required: ETB ${exp.amount.toLocaleString()}.`,
          );
        }

        const newBalance = Number((bankAccount.balance - exp.amount).toFixed(2));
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
            bankAccountId: dto.bankAccountId,
            type: 'WITHDRAWAL',
            amount: exp.amount,
            balanceAfter: newBalance,
            description: `Expense payout: ${exp.description} (${exp.expense_categories.name})`,
            reference: dto.reference || exp.expenseNo,
            transactionDate: new Date(),
            recordedById: userId || exp.submittedById,
          },
        });
        bankTxId = bankTx.id;

        await tx.bankAccount.update({
          where: { id: dto.bankAccountId },
          data: { balance: newBalance },
        });
      }

      return tx.expenseRecord.update({
        where: { id },
        data: {
          paidAt: new Date(),
          bankAccountId: dto?.bankAccountId || null,
          paymentMethod: dto?.paymentMethod || 'BANK_TRANSFER',
          bankTxRef: bankTxId || null,
        },
        include: {
          expense_categories: true,
          bank_accounts: true,
        },
      });
    }, { maxWait: 15000, timeout: 30000 });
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
