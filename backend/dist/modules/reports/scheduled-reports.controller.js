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
exports.ScheduledReportsController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const scheduled_reports_service_1 = require("./scheduled-reports.service");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const scheduled_reports_dto_1 = require("./dto/scheduled-reports.dto");
let ScheduledReportsController = class ScheduledReportsController {
    constructor(scheduledReportsService, prisma) {
        this.scheduledReportsService = scheduledReportsService;
        this.prisma = prisma;
    }
    async getAllScheduledReports() {
        const reports = await this.prisma.scheduledReport.findMany({
            orderBy: { createdAt: 'desc' },
        });
        return {
            success: true,
            data: reports,
            message: 'Scheduled reports retrieved successfully',
        };
    }
    async getReportHistory(query) {
        const page = query.page || 1;
        const limit = query.limit || 20;
        const skip = (page - 1) * limit;
        const [history, total] = await Promise.all([
            this.prisma.reportHistory.findMany({
                orderBy: { generatedAt: 'desc' },
                skip,
                take: limit,
            }),
            this.prisma.reportHistory.count(),
        ]);
        return {
            success: true,
            data: history,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
            message: 'Report history retrieved successfully',
        };
    }
    async getScheduledReport(id) {
        const report = await this.prisma.scheduledReport.findUnique({
            where: { id },
        });
        return {
            success: true,
            data: report,
            message: 'Scheduled report retrieved successfully',
        };
    }
    async createScheduledReport(createDto) {
        const report = await this.prisma.scheduledReport.create({
            data: createDto,
        });
        return {
            success: true,
            data: report,
            message: 'Scheduled report created successfully',
        };
    }
    async updateScheduledReport(id, updateDto) {
        const report = await this.prisma.scheduledReport.update({
            where: { id },
            data: updateDto,
        });
        return {
            success: true,
            data: report,
            message: 'Scheduled report updated successfully',
        };
    }
    async deleteScheduledReport(id) {
        await this.prisma.scheduledReport.delete({
            where: { id },
        });
        return {
            success: true,
            message: 'Scheduled report deleted successfully',
        };
    }
    async generateNow(id) {
        await this.scheduledReportsService.generateAndSendReport(id);
        return {
            success: true,
            message: 'Report generation initiated successfully',
        };
    }
};
exports.ScheduledReportsController = ScheduledReportsController;
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ScheduledReportsController.prototype, "getAllScheduledReports", null);
__decorate([
    (0, common_1.Get)('history/all'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], ScheduledReportsController.prototype, "getReportHistory", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ScheduledReportsController.prototype, "getScheduledReport", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [scheduled_reports_dto_1.CreateScheduledReportDto]),
    __metadata("design:returntype", Promise)
], ScheduledReportsController.prototype, "createScheduledReport", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, scheduled_reports_dto_1.UpdateScheduledReportDto]),
    __metadata("design:returntype", Promise)
], ScheduledReportsController.prototype, "updateScheduledReport", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ScheduledReportsController.prototype, "deleteScheduledReport", null);
__decorate([
    (0, common_1.Post)(':id/generate'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ScheduledReportsController.prototype, "generateNow", null);
exports.ScheduledReportsController = ScheduledReportsController = __decorate([
    (0, common_1.Controller)({ path: 'scheduled-reports', version: '1' }),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [scheduled_reports_service_1.ScheduledReportsService,
        prisma_service_1.PrismaService])
], ScheduledReportsController);
//# sourceMappingURL=scheduled-reports.controller.js.map