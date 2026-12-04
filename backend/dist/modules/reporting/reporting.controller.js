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
exports.ReportingController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const audit_service_1 = require("../audit/audit.service");
const reporting_dto_1 = require("./dto/reporting.dto");
const reporting_service_1 = require("./reporting.service");
let ReportingController = class ReportingController {
    constructor(reportingService, auditService) {
        this.reportingService = reportingService;
        this.auditService = auditService;
    }
    async getSalesAnalytics(query) {
        const data = await this.reportingService.getSalesAnalytics({
            fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
            toDate: query.toDate ? new Date(query.toDate) : undefined,
            customerId: query.customerId,
        });
        return {
            success: true,
            data,
            message: 'Sales analytics retrieved successfully',
        };
    }
    async getInventoryAnalytics() {
        const data = await this.reportingService.getInventoryAnalytics();
        return {
            success: true,
            data,
            message: 'Inventory analytics retrieved successfully',
        };
    }
    async getQualityAnalytics(query) {
        const data = await this.reportingService.getQualityAnalytics({
            fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
            toDate: query.toDate ? new Date(query.toDate) : undefined,
        });
        return {
            success: true,
            data,
            message: 'Quality analytics retrieved successfully',
        };
    }
    async getFinancialAnalytics(query) {
        const data = await this.reportingService.getFinancialAnalytics({
            fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
            toDate: query.toDate ? new Date(query.toDate) : undefined,
        });
        return {
            success: true,
            data,
            message: 'Financial analytics retrieved successfully',
        };
    }
    async getRoastingAnalytics(query) {
        const data = await this.reportingService.getRoastingAnalytics({
            fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
            toDate: query.toDate ? new Date(query.toDate) : undefined,
        });
        return {
            success: true,
            data,
            message: 'Roasting analytics retrieved successfully',
        };
    }
    async getDashboard(query) {
        const data = await this.reportingService.getDashboardData(query.dashboardId || 'default', {
            fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
            toDate: query.toDate ? new Date(query.toDate) : undefined,
        });
        return {
            success: true,
            data,
            message: 'Dashboard data retrieved successfully',
        };
    }
    async exportReport(body, userId) {
        const csv = await this.reportingService.exportReportCsv(body.reportType, body.data, {
            fromDate: body.fromDate ? new Date(body.fromDate) : undefined,
            toDate: body.toDate ? new Date(body.toDate) : undefined,
        });
        await this.auditService.log({
            userId,
            action: client_1.AuditAction.EXPORT,
            entityType: 'reporting',
            notes: JSON.stringify({ reportType: body.reportType }),
        });
        return {
            success: true,
            data: { csv, filename: `report-${body.reportType}-${Date.now()}.csv` },
            message: 'Report exported successfully',
        };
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
                        description: 'High-level overview of revenue, stock, QC pass rates, and roasting yield',
                        fields: ['totalRevenue', 'totalOrders', 'inventoryStatus', 'qualityPass', 'netProfit'],
                        exportType: 'sales',
                    },
                    {
                        id: 'sales-detailed',
                        name: 'Detailed Sales Report',
                        description: 'Comprehensive sales analysis with top customers and coffee origins',
                        fields: ['salesByCustomer', 'salesByOrigin', 'orderStatus', 'avgOrderValue'],
                        exportType: 'sales',
                    },
                    {
                        id: 'inventory-detailed',
                        name: 'Detailed Inventory Report',
                        description: 'Complete active stock, origin breakdown, warehouse distribution, and low-stock alerts',
                        fields: ['stockByOrigin', 'stockByWarehouse', 'lowStockItems', 'reservedKg'],
                        exportType: 'inventory',
                    },
                    {
                        id: 'quality-detailed',
                        name: 'Quality Control Report',
                        description: 'QC pass/rejection rates, defect averages, and grade distribution',
                        fields: ['passRate', 'avgDefects', 'gradeDistribution', 'passedCount'],
                        exportType: 'quality',
                    },
                    {
                        id: 'financial-detailed',
                        name: 'Financial Statement',
                        description: 'Revenue, collections, approved expenses, net profit, and receivable aging',
                        fields: ['totalRevenue', 'totalCollected', 'totalExpenses', 'netProfit', 'collectionRate'],
                        exportType: 'financial',
                    },
                    {
                        id: 'roasting-detailed',
                        name: 'Roasting Production Report',
                        description: 'Roasting job completion rates, batch counts, and average yield percentage',
                        fields: ['totalJobs', 'completedJobs', 'totalBatches', 'avgYieldPercent'],
                        exportType: 'roasting',
                    },
                ],
            },
            message: 'Report templates retrieved',
        };
    }
};
exports.ReportingController = ReportingController;
__decorate([
    (0, common_1.Get)('sales-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [reporting_dto_1.ReportingFilterDto]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getSalesAnalytics", null);
__decorate([
    (0, common_1.Get)('inventory-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getInventoryAnalytics", null);
__decorate([
    (0, common_1.Get)('quality-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [reporting_dto_1.ReportingFilterDto]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getQualityAnalytics", null);
__decorate([
    (0, common_1.Get)('financial-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [reporting_dto_1.ReportingFilterDto]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getFinancialAnalytics", null);
__decorate([
    (0, common_1.Get)('roasting-analytics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [reporting_dto_1.ReportingFilterDto]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getRoastingAnalytics", null);
__decorate([
    (0, common_1.Get)('dashboard'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [reporting_dto_1.DashboardQueryDto]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getDashboard", null);
__decorate([
    (0, common_1.Post)('export'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [reporting_dto_1.ExportReportDto, String]),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "exportReport", null);
__decorate([
    (0, common_1.Get)('dashboard-config'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getDashboardConfig", null);
__decorate([
    (0, common_1.Get)('templates'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReportingController.prototype, "getReportTemplates", null);
exports.ReportingController = ReportingController = __decorate([
    (0, common_1.Controller)({ path: 'reporting', version: '1' }),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [reporting_service_1.ReportingService,
        audit_service_1.AuditService])
], ReportingController);
//# sourceMappingURL=reporting.controller.js.map