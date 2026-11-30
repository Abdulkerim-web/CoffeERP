"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PayrollService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
let PayrollService = class PayrollService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async findAllRuns(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.payrollRun.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' },
                include: { users_payroll_runs_preparedByIdTousers: { select: { name: true } }, users_payroll_runs_approvedByIdTousers: { select: { name: true } }, _count: { select: { payroll_employees: true } } } }),
            this.prisma.payrollRun.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async generatePayroll(month, year, preparedById) {
        const existing = await this.prisma.payrollRun.findFirst({ where: { periodMonth: month, periodYear: year } });
        if (existing)
            throw new common_1.BadRequestException(`Payroll for ${month}/${year} already exists`);
        const users = await this.prisma.user.findMany({ where: { status: 'ACTIVE' } });
        const runNo = `PAY-RUN-${year}-${String(month).padStart(2, '0')}`;
        const baseSalary = 15000;
        const tax = 1500;
        const payrollRun = await this.prisma.payrollRun.create({
            data: { runNo, periodMonth: month, periodYear: year, totalGross: users.length * baseSalary, totalNet: users.length * (baseSalary - tax), preparedById },
        });
        await this.prisma.payrollEmployee.createMany({ data: users.map((u) => ({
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
    async approveRun(id, approvedById) {
        const run = await this.prisma.payrollRun.findUnique({ where: { id } });
        if (!run)
            throw new common_1.NotFoundException('Payroll run not found');
        if (run.status === 'APPROVED')
            throw new common_1.BadRequestException('Already approved');
        const updated = await this.prisma.payrollRun.update({ where: { id }, data: { status: 'APPROVED', approvedById, approvedAt: new Date() } });
        await this.notificationsService?.resolveActionableNotifications('PayrollRun', id);
        return updated;
    }
    async getRunEmployees(runId) {
        return this.prisma.payrollEmployee.findMany({ where: { payrollRunId: runId } });
    }
};
exports.PayrollService = PayrollService;
exports.PayrollService = PayrollService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], PayrollService);
//# sourceMappingURL=payroll.service.js.map