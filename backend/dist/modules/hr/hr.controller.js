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
exports.HrController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const hr_dto_1 = require("./dto/hr.dto");
const hr_service_1 = require("./hr.service");
const ALL_INTERNAL_ROLES = [
    client_1.UserRole.GENERAL_MANAGER,
    client_1.UserRole.OPERATIONS_MANAGER,
    client_1.UserRole.HR_MANAGER,
    client_1.UserRole.INVENTORY_MANAGER,
    client_1.UserRole.HEAD_ROASTER,
    client_1.UserRole.STORE_KEEPER,
    client_1.UserRole.QUALITY_INSPECTOR,
    client_1.UserRole.ACCOUNTANT,
    client_1.UserRole.DELIVERY_DRIVER,
    client_1.UserRole.SALES_REP,
];
const HR_ADMIN_ROLES = [
    client_1.UserRole.GENERAL_MANAGER,
    client_1.UserRole.OPERATIONS_MANAGER,
    client_1.UserRole.HR_MANAGER,
];
const HR_READ_ROLES = [
    client_1.UserRole.GENERAL_MANAGER,
    client_1.UserRole.OPERATIONS_MANAGER,
    client_1.UserRole.HR_MANAGER,
    client_1.UserRole.ACCOUNTANT,
];
let HrController = class HrController {
    constructor(svc) {
        this.svc = svc;
    }
    async getSummary() {
        return {
            success: true,
            data: await this.svc.getHrSummary(),
            message: 'HR summary retrieved',
        };
    }
    async getMyAttendanceStatus(uid) {
        return {
            success: true,
            data: await this.svc.getMyAttendanceStatus(uid),
            message: 'My attendance status retrieved',
        };
    }
    async getMyHistory(uid, q) {
        return {
            success: true,
            data: await this.svc.getMyHistory(uid, q),
            message: 'Personal attendance history retrieved',
        };
    }
    async clockIn(uid, body) {
        return {
            success: true,
            data: await this.svc.clockIn(uid, body),
            message: 'Clocked in successfully',
        };
    }
    async clockOut(uid, body) {
        return {
            success: true,
            data: await this.svc.clockOut(uid, body),
            message: 'Clocked out successfully',
        };
    }
    async startBreak(uid, body) {
        return {
            success: true,
            data: await this.svc.startBreak(uid, body),
            message: 'Break started',
        };
    }
    async endBreak(uid, body) {
        return {
            success: true,
            data: await this.svc.endBreak(uid, body),
            message: 'Break ended',
        };
    }
    async getAttendance(q, actor) {
        return this.svc.getAttendance(q, actor);
    }
    async getTodayRoster(q) {
        return {
            success: true,
            data: await this.svc.getTodayRoster(q),
            message: 'Today attendance roster retrieved',
        };
    }
    async getMonthlyCalendar(q) {
        return {
            success: true,
            data: await this.svc.getMonthlyCalendar(q),
            message: 'Monthly attendance calendar retrieved',
        };
    }
    async getAnalytics(q) {
        return {
            success: true,
            data: await this.svc.getAttendanceAnalytics(q),
            message: 'Attendance analytics retrieved',
        };
    }
    async markAttendance(body, uid) {
        return {
            success: true,
            data: await this.svc.markAttendance(body, uid),
            message: 'Attendance recorded',
        };
    }
    async bulkMarkAttendance(body, uid) {
        return {
            success: true,
            data: await this.svc.bulkMarkAttendance(body, uid),
            message: 'Bulk attendance updated',
        };
    }
    async updateAttendance(id, body, uid) {
        return {
            success: true,
            data: await this.svc.updateAttendance(id, body, uid),
            message: 'Attendance updated',
        };
    }
    async deleteAttendance(id, uid) {
        return {
            success: true,
            data: await this.svc.deleteAttendance(id, uid),
            message: 'Attendance record deleted',
        };
    }
    async listShifts() {
        return {
            success: true,
            data: await this.svc.listShifts(),
            message: 'Work shifts retrieved',
        };
    }
    async createShift(body, uid) {
        return {
            success: true,
            data: await this.svc.createShift(body, uid),
            message: 'Work shift created',
        };
    }
    async updateShift(id, body, uid) {
        return {
            success: true,
            data: await this.svc.updateShift(id, body, uid),
            message: 'Work shift updated',
        };
    }
    async assignShift(id, body, uid) {
        return {
            success: true,
            data: await this.svc.assignShift(id, body.userIds, uid),
            message: 'Employees assigned to shift',
        };
    }
    async findCorrections(q, actor) {
        return this.svc.findCorrections(q, actor);
    }
    async createCorrection(body, uid) {
        return {
            success: true,
            data: await this.svc.createCorrection(body, uid),
            message: 'Correction request submitted',
        };
    }
    async reviewCorrection(id, body, reviewer) {
        return {
            success: true,
            data: await this.svc.reviewCorrection(id, body, reviewer),
            message: 'Correction request reviewed',
        };
    }
    async findLeaves(q, actor) {
        return this.svc.findAllLeaves(q, actor);
    }
    async getLeaveBalances(actor, userId) {
        return {
            success: true,
            data: await this.svc.getLeaveBalances(actor, userId),
            message: 'Leave balances retrieved',
        };
    }
    async applyLeave(body, uid) {
        return {
            success: true,
            data: await this.svc.applyLeave(body, uid),
            message: 'Applied',
        };
    }
    async approveLeave(id, body, uid) {
        return {
            success: true,
            data: await this.svc.approveLeave(id, body, uid),
            message: 'Updated',
        };
    }
};
exports.HrController = HrController;
__decorate([
    (0, common_1.Get)('summary'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getSummary", null);
__decorate([
    (0, common_1.Get)('attendance/me/status'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getMyAttendanceStatus", null);
__decorate([
    (0, common_1.Get)('attendance/me/history'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.CalendarQueryDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getMyHistory", null);
__decorate([
    (0, common_1.Post)('attendance/clock-in'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.ClockInDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "clockIn", null);
__decorate([
    (0, common_1.Post)('attendance/clock-out'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.ClockOutDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "clockOut", null);
__decorate([
    (0, common_1.Post)('attendance/break/start'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.BreakActionDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "startBreak", null);
__decorate([
    (0, common_1.Post)('attendance/break/end'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.BreakActionDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "endBreak", null);
__decorate([
    (0, common_1.Get)('attendance'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.AttendanceQueryDto, Object]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getAttendance", null);
__decorate([
    (0, common_1.Get)('attendance/today'),
    (0, roles_decorator_1.Roles)(...HR_READ_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.TodayRosterQueryDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getTodayRoster", null);
__decorate([
    (0, common_1.Get)('attendance/calendar'),
    (0, roles_decorator_1.Roles)(...HR_READ_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.CalendarQueryDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getMonthlyCalendar", null);
__decorate([
    (0, common_1.Get)('attendance/analytics'),
    (0, roles_decorator_1.Roles)(...HR_READ_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.AnalyticsQueryDto]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getAnalytics", null);
__decorate([
    (0, common_1.Post)('attendance/mark'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.MarkAttendanceDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "markAttendance", null);
__decorate([
    (0, common_1.Post)('attendance/bulk-mark'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.BulkMarkAttendanceDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "bulkMarkAttendance", null);
__decorate([
    (0, common_1.Put)('attendance/:id'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.UpdateAttendanceDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "updateAttendance", null);
__decorate([
    (0, common_1.Delete)('attendance/:id'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "deleteAttendance", null);
__decorate([
    (0, common_1.Get)('shifts'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HrController.prototype, "listShifts", null);
__decorate([
    (0, common_1.Post)('shifts'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.CreateShiftDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "createShift", null);
__decorate([
    (0, common_1.Put)('shifts/:id'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.UpdateShiftDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "updateShift", null);
__decorate([
    (0, common_1.Post)('shifts/:id/assign'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.AssignShiftDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "assignShift", null);
__decorate([
    (0, common_1.Get)('corrections'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.CorrectionQueryDto, Object]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "findCorrections", null);
__decorate([
    (0, common_1.Post)('corrections'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.CreateCorrectionDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "createCorrection", null);
__decorate([
    (0, common_1.Put)('corrections/:id/review'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.ReviewCorrectionDto, Object]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "reviewCorrection", null);
__decorate([
    (0, common_1.Get)('leaves'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.LeaveQueryDto, Object]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "findLeaves", null);
__decorate([
    openapi.ApiQuery({ name: "userId", required: false }),
    (0, common_1.Get)('leaves/balances'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "getLeaveBalances", null);
__decorate([
    (0, common_1.Post)('leaves'),
    (0, roles_decorator_1.Roles)(...ALL_INTERNAL_ROLES),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hr_dto_1.ApplyLeaveDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "applyLeave", null);
__decorate([
    (0, common_1.Put)('leaves/:id/approve'),
    (0, roles_decorator_1.Roles)(...HR_ADMIN_ROLES),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hr_dto_1.ApproveLeaveDto, String]),
    __metadata("design:returntype", Promise)
], HrController.prototype, "approveLeave", null);
exports.HrController = HrController = __decorate([
    (0, swagger_1.ApiTags)('HR'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'hr', version: '1' }),
    __metadata("design:paramtypes", [hr_service_1.HrService])
], HrController);
//# sourceMappingURL=hr.controller.js.map