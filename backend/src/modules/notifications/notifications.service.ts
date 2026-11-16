import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMyNotifications(userId: string, query: PaginationDto & { type?: string }) {
    const { page = 1, limit = 20, type } = query;
    const skip = (page - 1) * limit;
    
    const where: any = { userId };
    if (type) {
      where.type = type;
    }
    
    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip, take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, isRead: false } });
  }

  async getCountByType(userId: string): Promise<Record<string, number>> {
    const notifications = await this.prisma.notification.groupBy({
      by: ['type'],
      where: { userId },
      _count: { type: true },
    });

    const countByType: Record<string, number> = {};
    notifications.forEach((n) => {
      countByType[n.type] = n._count.type;
    });

    return countByType;
  }

  async markRead(id: string, userId: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllRead(userId: string, type?: string) {
    const where: any = { userId, isRead: false };
    if (type) {
      where.type = type;
    }
    
    return this.prisma.notification.updateMany({
      where,
      data: { isRead: true, readAt: new Date() },
    });
  }

  async create(data: {
    userId: string;
    type: string;
    title: string;
    message: string;
    entityType?: string;
    entityId?: string;
  }) {
    return this.prisma.notification.create({ data: data as any });
  }

  async deleteRead(userId: string) {
    return this.prisma.notification.deleteMany({
      where: { userId, isRead: true },
    });
  }

  async deleteAll(userId: string) {
    return this.prisma.notification.deleteMany({
      where: { userId },
    });
  }
}
