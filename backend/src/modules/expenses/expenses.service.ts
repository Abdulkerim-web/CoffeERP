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

  async markPaid(id: string) {
    const exp = await this.prisma.expenseRecord.findUnique({ where: { id } });
    if (!exp) throw new NotFoundException('Expense not found.');
    if (exp.status !== 'APPROVED') throw new BadRequestException('Expense must be approved before marking paid.');
    return this.prisma.expenseRecord.update({ where: { id }, data: { paidAt: new Date() } });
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
