import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCustomerDto) {
    // 1. Prevent duplicate customer records by phone, name, or TIN
    const existing = await this.prisma.customer.findFirst({
      where: {
        OR: [
          { phone: dto.phone },
          { name: { equals: dto.name, mode: 'insensitive' } },
          ...(dto.tinNumber ? [{ tinNumber: dto.tinNumber }] : []),
        ],
        isActive: true,
      },
    });

    if (existing) {
      throw new BadRequestException(
        `A customer with this name, phone, or TIN already exists (${existing.name} - ${existing.customerId}).`,
      );
    }

    // 2. Sequential collision-free customerId generation
    const lastCustomer = await this.prisma.customer.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { customerId: true },
    });
    let nextNum = 1;
    if (lastCustomer?.customerId) {
      const match = lastCustomer.customerId.match(/\d+/);
      if (match) nextNum = parseInt(match[0], 10) + 1;
    }
    let customerId = `CUST-${String(nextNum).padStart(3, '0')}`;
    while (await this.prisma.customer.findUnique({ where: { customerId } })) {
      nextNum++;
      customerId = `CUST-${String(nextNum).padStart(3, '0')}`;
    }

    return this.prisma.customer.create({
      data: {
        customerId,
        ...dto,
      },
    });
  }

  async findAll(query: PaginationDto & { businessType?: string; creditStatus?: string }) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', order = 'desc', businessType, creditStatus } = query as any;
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerWhereInput = {
      isActive: true,
      ...(businessType && { businessType }),
      ...(creditStatus && { creditStatus }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { customerId: { contains: search, mode: 'insensitive' } },
          { city: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          { contactPerson: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [customers, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: order },
        include: {
          customer_branches: { where: { isMain: true } },
          sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
          _count: { select: { orders: true } },
        },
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
        sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
        attribution_audits: {
          orderBy: { correctedAt: 'desc' },
          take: 10,
          include: {
            previous_sales_rep: { select: { repCode: true, fullName: true } },
            new_sales_rep: { select: { repCode: true, fullName: true } },
            corrected_by: { select: { name: true, email: true } },
          },
        },
        customer_sales_reps: { include: { users: { select: { name: true, email: true } } } },
        customer_receivables: { where: { status: { not: 'PAID' } }, take: 5, orderBy: { createdAt: 'desc' } },
        orders: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            orderNo: true,
            status: true,
            totalAmount: true,
            createdAt: true,
            deliveryDate: true,
          },
        },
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
    const overdue = receivables.filter((r) => r.dueDate < new Date() && r.status !== 'PAID');
    return {
      receivables,
      totalBalance,
      overdueCount: overdue.length,
      overdueAmount: overdue.reduce((s, r) => s + r.balance, 0),
    };
  }

  /**
   * Complete customer order history with product lines and approval audit
   */
  async getCustomerOrders(customerId: string) {
    await this.findOne(customerId);
    return this.prisma.order.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: {
        order_line_items: {
          include: {
            coffee_origins: { select: { id: true, name: true, code: true } },
            package_sizes: { select: { id: true, name: true, weightKg: true } },
            packing_materials: { select: { id: true, name: true } },
          },
        },
        users_orders_createdByIdTousers: { select: { id: true, name: true, email: true } },
        users_orders_approvedByIdTousers: { select: { id: true, name: true, email: true } },
      },
    });
  }
}
