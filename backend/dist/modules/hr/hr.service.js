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
exports.HrService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
let HrService = class HrService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async findAllLeaves(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.leaveRequest.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' },
                include: { users_leave_requests_userIdTousers: { select: { name: true, employeeId: true, department: true } } } }),
            this.prisma.leaveRequest.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async applyLeave(data, userId) {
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
    async approveLeave(id, approved, reason) {
        const leave = await this.prisma.leaveRequest.findUnique({ where: { id } });
        if (!leave)
            throw new common_1.NotFoundException('Leave request not found');
        const updated = await this.prisma.leaveRequest.update({ where: { id },
            data: { status: approved ? 'APPROVED' : 'REJECTED', ...(reason && { reason }) } });
        await this.notificationsService?.resolveActionableNotifications('LeaveRequest', id);
        return updated;
    }
    async getAttendance(query) {
        const { page = 1, limit = 50, userId, date } = query;
        const skip = (page - 1) * limit;
        const where = {};
        if (userId)
            where.userId = userId;
        if (date)
            where.date = new Date(date);
        const [data, total] = await Promise.all([
            this.prisma.attendanceRecord.findMany({ where, skip, take: limit, orderBy: { date: 'desc' },
                include: { users: { select: { name: true, employeeId: true } } } }),
            this.prisma.attendanceRecord.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getHrSummary() {
        const [totalEmployees, activeLeaves, pendingLeaves, presentToday] = await Promise.all([
            this.prisma.user.count({ where: { status: 'ACTIVE' } }),
            this.prisma.leaveRequest.count({ where: { status: 'APPROVED', startDate: { lte: new Date() }, endDate: { gte: new Date() } } }),
            this.prisma.leaveRequest.count({ where: { status: 'PENDING' } }),
            this.prisma.attendanceRecord.count({ where: { date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
        ]);
        return { totalEmployees, activeLeaves, pendingLeaves, presentToday };
    }
};
exports.HrService = HrService;
exports.HrService = HrService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], HrService);
//# sourceMappingURL=hr.service.js.map