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
exports.AlertsController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const alerts_service_1 = require("./alerts.service");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const alerts_dto_1 = require("./dto/alerts.dto");
let AlertsController = class AlertsController {
    constructor(alertsService, prisma) {
        this.alertsService = alertsService;
        this.prisma = prisma;
    }
    async getAllRules() {
        const rules = await this.prisma.alertRule.findMany({
            orderBy: { createdAt: 'desc' },
        });
        return {
            success: true,
            data: rules,
            message: 'Alert rules retrieved successfully',
        };
    }
    async getRule(id) {
        const rule = await this.prisma.alertRule.findUnique({
            where: { id },
        });
        return {
            success: true,
            data: rule,
            message: 'Alert rule retrieved successfully',
        };
    }
    async createRule(createDto) {
        const rule = await this.prisma.alertRule.create({
            data: {
                ...createDto,
                recipientRoles: createDto.recipientRoles ?? ['GENERAL_MANAGER'],
                recipientEmails: createDto.recipientEmails ?? [],
            },
        });
        return {
            success: true,
            data: rule,
            message: 'Alert rule created successfully',
        };
    }
    async updateRule(id, updateDto) {
        const rule = await this.prisma.alertRule.update({
            where: { id },
            data: updateDto,
        });
        return {
            success: true,
            data: rule,
            message: 'Alert rule updated successfully',
        };
    }
    async deleteRule(id) {
        await this.prisma.alertRule.delete({
            where: { id },
        });
        return {
            success: true,
            message: 'Alert rule deleted successfully',
        };
    }
    async getHistory(query) {
        const page = query.page || 1;
        const limit = query.limit || 20;
        const skip = (page - 1) * limit;
        const [history, total] = await Promise.all([
            this.prisma.alertHistory.findMany({
                orderBy: { triggeredAt: 'desc' },
                skip,
                take: limit,
            }),
            this.prisma.alertHistory.count(),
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
            message: 'Alert history retrieved successfully',
        };
    }
    async triggerLowStockCheck() {
        await this.alertsService.checkLowStockAlerts();
        return {
            success: true,
            message: 'Low stock alert check triggered successfully',
        };
    }
    async triggerOverdueInvoiceCheck() {
        await this.alertsService.checkOverdueInvoices();
        return {
            success: true,
            message: 'Overdue invoice alert check triggered successfully',
        };
    }
    async triggerMaintenanceCheck() {
        await this.alertsService.checkMaintenanceDue();
        return {
            success: true,
            message: 'Maintenance due alert check triggered successfully',
        };
    }
};
exports.AlertsController = AlertsController;
__decorate([
    (0, common_1.Get)('rules'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "getAllRules", null);
__decorate([
    (0, common_1.Get)('rules/:id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "getRule", null);
__decorate([
    (0, common_1.Post)('rules'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [alerts_dto_1.CreateAlertRuleDto]),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "createRule", null);
__decorate([
    (0, common_1.Patch)('rules/:id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, alerts_dto_1.UpdateAlertRuleDto]),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "updateRule", null);
__decorate([
    (0, common_1.Delete)('rules/:id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "deleteRule", null);
__decorate([
    (0, common_1.Get)('history'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "getHistory", null);
__decorate([
    (0, common_1.Post)('trigger/low-stock'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 201 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "triggerLowStockCheck", null);
__decorate([
    (0, common_1.Post)('trigger/overdue-invoices'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 201 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "triggerOverdueInvoiceCheck", null);
__decorate([
    (0, common_1.Post)('trigger/maintenance-due'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER'),
    openapi.ApiResponse({ status: 201 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertsController.prototype, "triggerMaintenanceCheck", null);
exports.AlertsController = AlertsController = __decorate([
    (0, common_1.Controller)({ path: 'alerts', version: '1' }),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [alerts_service_1.AlertsService,
        prisma_service_1.PrismaService])
], AlertsController);
//# sourceMappingURL=alerts.controller.js.map