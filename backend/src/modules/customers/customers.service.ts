import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCustomerDto) {
    const count = await this.prisma.customer.count();
    const customerId = `CUST-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.customer.create({ data: { customerId, ...dto } });
  }

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', order = 'desc' } = query;
    const skip = (page - 1) * limit;
    const where: Prisma.CustomerWhereInput = {
      isActive: true,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { customerId: { contains: search, mode: 'insensitive' } },
          { city: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    const [customers, total] = await Promise.all([
      this.prisma.customer.findMany({
        where, skip, take: limit, orderBy: { [sortBy]: order },
        include: { customer_branches: { where: { isMain: true } } },
      }),
      this.prisma.customer.count({ where }),
    ]);
    return paginate(customers, total, page, limit);
  }

  async findOne(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        customer_branches: true,
        customer_sales_reps: { include: { users: { select: { name: true, email: true } } } },
        customer_receivables: { where: { status: { not: 'PAID' } }, take: 5, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!customer) throw new NotFoundException(`Customer '${id}' not found.`);
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto) {
    await this.findOne(id);
    return this.prisma.customer.update({ where: { id }, data: dto });
  }

  async addBranch(customerId: string, branch: { branchName: string; address: string; phone?: string; contactPerson?: string; isMain?: boolean }) {
    return this.prisma.customerBranch.create({ data: { customerId, ...branch } });
  }

  async assignSalesRep(customerId: string, userId: string) {
    return this.prisma.customerSalesRep.upsert({
      where: { customerId_userId: { customerId, userId } },
      update: { isActive: true },
      create: { customerId, userId },
    });
  }

  async getReceivables(customerId: string) {
    const receivables = await this.prisma.customerReceivable.findMany({
      where: { customerId, status: { not: 'PAID' } },
      include: { orders: { select: { orderNo: true } } },
      orderBy: { dueDate: 'asc' },
    });
    const totalBalance = receivables.reduce((sum, r) => sum + r.balance, 0);
    const overdue = receivables.filter(r => r.dueDate < new Date() && r.status !== 'PAID');
    return { receivables, totalBalance, overdueCount: overdue.length, overdueAmount: overdue.reduce((s, r) => s + r.balance, 0) };
  }
}
