import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPayment(receivableId: string, amount: number, method: string, reference: string | undefined, bankAccountId: string | undefined, recordedById: string) {
    const receivable = await this.prisma.customerReceivable.findUnique({ where: { id: receivableId } });
    if (!receivable) throw new NotFoundException('Invoice not found.');
    if (receivable.status === 'PAID') throw new BadRequestException('Invoice already fully paid.');
    if (amount > receivable.balance) throw new BadRequestException(`Amount exceeds balance. Max: ${receivable.balance}`);

    const count = await this.prisma.paymentTransaction.count();
    const paymentNo = `PAY-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    const newPaid = receivable.paidAmount + amount;
    const newBalance = receivable.totalAmount - newPaid;
    const newStatus = newBalance <= 0 ? 'PAID' : 'PARTIAL';

    return this.prisma.$transaction(async (tx) => {
      await tx.customerReceivable.update({
        where: { id: receivableId },
        data: { paidAmount: newPaid, balance: newBalance, status: newStatus as any },
      });
      return tx.paymentTransaction.create({
        data: { paymentNo, customerId: receivable.customerId, receivableId, amount, method, reference, bankAccountId, recordedById },
        include: { customers: { select: { name: true } }, users: { select: { name: true } } },
      });
    });
  }

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.customerReceivable.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { customers: { select: { name: true } }, orders: { select: { orderNo: true } }, payment_transactions: true },
      }),
      this.prisma.customerReceivable.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async getAgingReport() {
    const now = new Date();
    const receivables = await this.prisma.customerReceivable.findMany({
      where: { status: { not: 'PAID' } },
      include: { customers: { select: { name: true, customerId: true } } },
    });
    const buckets = { current: 0, days30: 0, days60: 0, days90: 0, over90: 0 };
    for (const r of receivables) {
      const days = Math.floor((now.getTime() - r.dueDate.getTime()) / 86400000);
      if (days <= 0) buckets.current += r.balance;
      else if (days <= 30) buckets.days30 += r.balance;
      else if (days <= 60) buckets.days60 += r.balance;
      else if (days <= 90) buckets.days90 += r.balance;
      else buckets.over90 += r.balance;
    }
    return { buckets, receivables, totalOutstanding: receivables.reduce((s, r) => s + r.balance, 0) };
  }
}
