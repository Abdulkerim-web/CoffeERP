import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class HrService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async findAllLeaves(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { users_leave_requests_userIdTousers: { select: { name: true, employeeId: true, department: true } } } }),
      this.prisma.leaveRequest.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async applyLeave(data: any, userId: string) {
    const count = await this.prisma.leaveRequest.count();
    const requestNo = `LV-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    const daysRequested = Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
    const created = await this.prisma.leaveRequest.create({
      data: {
        requestNo,
        userId,
        daysRequested,
        leaveType: data.leaveType,
        startDate,
        endDate,
        reason: data.reason,
      },
      include: { users_leave_requests_userIdTousers: { select: { name: true } } },
    });
    await this.notificationsService?.notifyManagersActionRequired({
      type: 'APPROVAL',
      title: `Leave Request Approval Required — ${created.requestNo}`,
      message: `${created.users_leave_requests_userIdTousers?.name || 'Employee'} requested ${daysRequested} day(s) of ${data.leaveType} leave.`,
      entityType: 'LeaveRequest',
      entityId: created.id,
    });
    return created;
  }

  async approveLeave(id: string, approved: boolean, reason?: string) {
    const leave = await this.prisma.leaveRequest.findUnique({ where: { id } });
    if (!leave) throw new NotFoundException('Leave request not found');
    const updated = await this.prisma.leaveRequest.update({ where: { id },
      data: { status: approved ? 'APPROVED' : 'REJECTED', ...(reason && { reason }) } });
    await this.notificationsService?.resolveActionableNotifications('LeaveRequest', id);
    return updated;
  }

  async getAttendance(query: any) {
    const { page = 1, limit = 50, userId, date } = query;
    const skip = (page - 1) * limit;
    const where: any = {};
    if (userId) where.userId = userId;
    if (date) where.date = new Date(date);
    const [data, total] = await Promise.all([
      this.prisma.attendanceRecord.findMany({ where, skip, take: limit, orderBy: { date: 'desc' },
        include: { users: { select: { name: true, employeeId: true } } } }),
      this.prisma.attendanceRecord.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async getHrSummary() {
    const [totalEmployees, activeLeaves, pendingLeaves, presentToday] = await Promise.all([
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
      this.prisma.leaveRequest.count({ where: { status: 'APPROVED', startDate: { lte: new Date() }, endDate: { gte: new Date() } } }),
      this.prisma.leaveRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.attendanceRecord.count({ where: { date: { gte: new Date(new Date().setHours(0,0,0,0)) } } }),
    ]);
    return { totalEmployees, activeLeaves, pendingLeaves, presentToday };
  }
}