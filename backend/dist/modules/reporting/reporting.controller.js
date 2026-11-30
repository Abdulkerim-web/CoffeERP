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
var ReportingController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportingController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const reporting_service_1 = require("./reporting.service");
const audit_service_1 = require("../audit/audit.service");
let ReportingController = ReportingController_1 = class ReportingController {
    constructor(reportingService, auditService) {
        this.reportingService = reportingService;
        this.auditService = auditService;
        this.logger = new common_1.Logger(ReportingController_1.name);
    }
    async getSalesAnalytics(fromDate, toDate, customerId, user) {
        try {
            const filter = {
                fromDate: fromDate ? new Date(fromDate) : undefined,
                toDate: toDate ? new Date(toDate) : undefined,
                customerId,
            };
            const data = await this.reportingService.getSalesAnalytics(filter);
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'reporting:sales',
                details: JSON.stringify({ filter }),
            });
            return {
                success: true,
                data,
                message: 'Sales analytics retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Sales analytics error:', error);
            return {
                success: false,
                error: 'SALES_ANALYTICS_ERROR',
                message: 'Failed to retrieve sales analytics',
            };
        }
    }
    async getInventoryAnalytics(user) {
        try {
            const data = await this.reportingService.getInventoryAnalytics();
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'reporting:inventory',
            });
            return {
                success: true,
                data,
                message: 'Inventory analytics retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Inventory analytics error:', error);
            return {
                success: false,
                error: 'INVENTORY_ANALYTICS_ERROR',
                message: 'Failed to retrieve inventory analytics',
            };
        }
    }
    async getQualityAnalytics(fromDate, toDate, user) {
        try {
            const filter = {
                fromDate: fromDate ? new Date(fromDate) : undefined,
                toDate: toDate ? new Date(toDate) : undefined,
            };
            const data = await this.reportingService.getQualityAnalytics(filter);
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'reporting:quality',
                details: JSON.stringify({ filter }),
            });
            return {
                success: true,
                data,
                message: 'Quality analytics retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Quality analytics error:', error);
            return {
                success: false,
                error: 'QUALITY_ANALYTICS_ERROR',
                message: 'Failed to retrieve quality analytics',
            };
        }
    }
    async getFinancialAnalytics(fromDate, toDate, user) {
        try {
            const filter = {
                fromDate: fromDate ? new Date(fromDate) : undefined,
                toDate: toDate ? new Date(toDate) : undefined,
            };
            const data = await this.reportingService.getFinancialAnalytics(filter);
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'reporting:financial',
                details: JSON.stringify({ filter }),
            });
            return {
                success: true,
                data,
                message: 'Financial analytics retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Financial analytics error:', error);
            return {
                success: false,
                error: 'FINANCIAL_ANALYTICS_ERROR',
                message: 'Failed to retrieve financial analytics',
            };
        }
    }
    async getRoastingAnalytics(fromDate, toDate, user) {
        try {
            const filter = {
                fromDate: fromDate ? new Date(fromDate) : undefined,
                toDate: toDate ? new Date(toDate) : undefined,
            };
            const data = await this.reportingService.getRoastingAnalytics(filter);
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'reporting:roasting',
                details: JSON.stringify({ filter }),
            });
            return {
                success: true,
                data,
                message: 'Roasting analytics retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Roasting analytics error:', error);
            return {
                success: false,
                error: 'ROASTING_ANALYTICS_ERROR',
                message: 'Failed to retrieve roasting analytics',
            };
        }
    }
    async getDashboard(dashboardId = 'default', user) {
        try {
            const data = await this.reportingService.getDashboardData(dashboardId);
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'reporting:dashboard',
                details: JSON.stringify({ dashboardId }),
            });
            return {
                success: true,
                data,
                message: 'Dashboard data retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Dashboard error:', error);
            return {
                success: false,
                error: 'DASHBOARD_ERROR',
                message: 'Failed to retrieve dashboard data',
            };
        }
    }
    async exportReport(body, user) {
        try {
            const csv = await this.reportingService.exportReportCsv(body.reportType, body.data);
            await this.auditService.log({
                userId: user?.id,
                action: 'EXPORT',
                entityType: 'reporting',
                details: JSON.stringify({ reportType: body.reportType }),
            });
            return {
                success: true,
                data: { csv, filename: `report-${body.reportType}-${Date.now()}.csv` },
                message: 'Report exported successfully',
            };
        }
        catch (error) {
            this.logger.error('Export error:', error);
            return {
                success: false,
                error: 'EXPORT_ERROR',
                message: 'Failed to export report',
            };
        }
    }
    async getDashboardConfig() {
        return {
            success: true,
            data: {
                availableWidgets: [
                    { id: 'sales', name: 'Sales Analytics', icon: '📈', dataSource: 'sales-analytics' },
                    { id: 'inventory', name: 'Inventory Analytics', icon: '📦', dataSource: 'inventory-analytics' },
                    { id: 'quality', name: 'Quality Analytics', icon: '✓', dataSource: 'quality-analytics' },
                    { id: 'financial', name: 'Financial Analytics', icon: '💰', dataSource: 'financial-analytics' },
                    { id: 'roasting', name: 'Roasting Performance', icon: '🔥', dataSource: 'roasting-analytics' },
                ],
                defaultLayout: ['sales', 'inventory', 'quality', 'financial', 'roasting'],
                refreshInterval: 300000,
            },
            message: 'Dashboard configuration retrieved',
        };
    }
    async getReportTemplates() {
        return {
            success: true,
            data: {
                templates: [
                    {
                        id: 'executive-summary',
                        name: 'Executive Summary',
                        description: 'High-level overview of all metrics',
                        fields: ['totalRevenue', 'totalOrders', 'inventoryStatus', 'qualityPass'],
                    },
                    {
                        id: 'sales-detailed',
                        name: 'Detailed Sales Report',
                        description: 'Comprehensive sales analysis with trends',
                        fields: ['salesByCustomer', 'salesByOrigin', 'orderStatus', 'topProducts'],
                    },
                    {
                        id: 'inventory-detailed',
                        name: 'Detailed Inventory Report',
                        description: 'Complete stock and warehouse analysis',
                        fields: ['stockByOrigin', 'stockByWarehouse', 'lowStockItems', 'reservations'],
                    },
                    {
                        id: 'quality-detailed',
                        name: 'Quality Control Report',
                        description: 'Inspection results and grade distribution',
                        fields: ['passRate', 'defectAnalysis', 'gradeDistribution', 'trends'],
                    },
                    {
                        id: 'financial-detailed',
                        name: 'Financial Statement',
                        description: 'Revenue, expenses, and profitability analysis',
                        fields: ['revenue', 'expenses', 'profit', 'cashFlow', 'ratios'],
                    },
                ],
            },
            message: 'Report templates retrieved',
        };
    }
};
exports.ReportingController = ReportingController;
__decorate([
    openapi.ApiQuery({ name: "fromDate", required: false }),
    openapi.ApiQuery({ name: "toDate", required: false }),
    openapi.ApiQuery({ name: "customerId", required: false }),
    (0, common_1.Get)('sales-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Query)('fromDate')),
    __param(1, (0, common_1.Query)('toDate')),
    __param(2, (0, common_1.Query)('customerId')),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getSalesAnalytics", null);
__decorate([
    (0, common_1.Get)('inventory-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getInventoryAnalytics", null);
__decorate([
    openapi.ApiQuery({ name: "fromDate", required: false }),
    openapi.ApiQuery({ name: "toDate", required: false }),
    (0, common_1.Get)('quality-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.HEAD_ROASTER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Query)('fromDate')),
    __param(1, (0, common_1.Query)('toDate')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getQualityAnalytics", null);
__decorate([
    openapi.ApiQuery({ name: "fromDate", required: false }),
    openapi.ApiQuery({ name: "toDate", required: false }),
    (0, common_1.Get)('financial-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Query)('fromDate')),
    __param(1, (0, common_1.Query)('toDate')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getFinancialAnalytics", null);
__decorate([
    openapi.ApiQuery({ name: "fromDate", required: false }),
    openapi.ApiQuery({ name: "toDate", required: false }),
    (0, common_1.Get)('roasting-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Query)('fromDate')),
    __param(1, (0, common_1.Query)('toDate')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getRoastingAnalytics", null);
__decorate([
    openapi.ApiQuery({ name: "dashboardId", required: false }),
    (0, common_1.Get)('dashboard'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Query)('dashboardId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getDashboard", null);
__decorate([
    (0, common_1.Post)('export'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "exportReport", null);
__decorate([
    (0, common_1.Get)('dashboard-config'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getDashboardConfig", null);
__decorate([
    (0, common_1.Get)('templates'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getReportTemplates", null);
exports.ReportingController = ReportingController = ReportingController_1 = __decorate([
    (0, common_1.Controller)('api/v1/reporting'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [reporting_service_1.ReportingService,
        audit_service_1.AuditService])
], ReportingController);
//# sourceMappingURL=reporting.controller.js.map