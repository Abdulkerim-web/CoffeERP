import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto & { status?: string }) {
    const { page = 1, limit = 20, status } = query;
    const skip = (page - 1) * limit;
    const where: any = {};
    if (status && status !== 'ALL') where.status = status;
    const [data, total] = await Promise.all([
      this.prisma.approval.findMany({
        where,
        skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          users_approvals_requestedByIdTousers: { select: { name: true, role: true, employeeId: true } },
          users_approvals_actionedByIdTousers:  { select: { name: true, role: true } },
        },
      }),
      this.prisma.approval.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findPending(query: PaginationDto) {
    return this.findAll({ ...query, status: 'PENDING' });
  }

  async getStats() {
    const [total, pending, approved, rejected] = await Promise.all([
      this.prisma.approval.count(),
      this.prisma.approval.count({ where: { status: 'PENDING' } }),
      this.prisma.approval.count({ where: { status: 'APPROVED' } }),
      this.prisma.approval.count({ where: { status: 'REJECTED' } }),
    ]);
    return { total, pending, approved, rejected };
  }

  async getPendingCount() {
    return this.prisma.approval.count({ where: { status: 'PENDING' } });
  }

  async approve(id: string, actionedById: string, comments?: string) {
    return this.prisma.approval.update({
      where: { id },
      data: { status: 'APPROVED', actionedById, actionedAt: new Date(), ...(comments && { comments }) },
    });
  }

  async reject(id: string, actionedById: string, reason: string) {
    return this.prisma.approval.update({
      where: { id },
      data: { status: 'REJECTED', actionedById, actionedAt: new Date(), rejectionReason: reason },
    });
  }
}
