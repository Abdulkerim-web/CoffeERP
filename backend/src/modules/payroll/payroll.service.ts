import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async findAllRuns(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.payrollRun.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { users_payroll_runs_preparedByIdTousers: { select: { name: true } }, users_payroll_runs_approvedByIdTousers: { select: { name: true } }, _count: { select: { payroll_employees: true } } } }),
      this.prisma.payrollRun.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async generatePayroll(month: number, year: number, preparedById: string) {
    const existing = await this.prisma.payrollRun.findFirst({ where: { periodMonth: month, periodYear: year } });
    if (existing) throw new BadRequestException(`Payroll for ${month}/${year} already exists`);
    const users = await this.prisma.user.findMany({ where: { status: 'ACTIVE' } });
    const runNo = `PAY-RUN-${year}-${String(month).padStart(2, '0')}`;
    const baseSalary = 15000;
    const tax = 1500;
    const payrollRun = await this.prisma.payrollRun.create({
      data: { runNo, periodMonth: month, periodYear: year, totalGross: users.length * baseSalary, totalNet: users.length * (baseSalary - tax), preparedById },
    });
    await this.prisma.payrollEmployee.createMany({ data: users.map((u: any) => ({
      payrollRunId: payrollRun.id, userId: u.id, employeeName: u.name, employeeId: u.employeeId ?? u.id,
      basicSalary: baseSalary, grossSalary: baseSalary, incomeTax: tax, netSalary: baseSalary - tax, totalDeductions: tax,
    })) });
    await this.notificationsService?.notifyManagersActionRequired({
      type: 'PAYROLL',
      title: `Payroll Run Approval Required — ${runNo}`,
      message: `Payroll run ${runNo} for ${month}/${year} (${users.length} employees, Net ETB ${Number(payrollRun.totalNet).toLocaleString()}) is awaiting Manager approval.`,
      entityType: 'PayrollRun',
      entityId: payrollRun.id,
    });
    return this.prisma.payrollRun.findUnique({ where: { id: payrollRun.id }, include: { _count: { select: { payroll_employees: true } } } });
  }

  async approveRun(id: string, approvedById: string) {
    const run = await this.prisma.payrollRun.findUnique({ where: { id } });
    if (!run) throw new NotFoundException('Payroll run not found');
    if (run.status === 'APPROVED') throw new BadRequestException('Already approved');
    const updated = await this.prisma.payrollRun.update({ where: { id }, data: { status: 'APPROVED', approvedById, approvedAt: new Date() } });
    await this.notificationsService?.resolveActionableNotifications('PayrollRun', id);
    return updated;
  }

  async getRunEmployees(runId: string) {
    return this.prisma.payrollEmployee.findMany({ where: { payrollRunId: runId } });
  }
}