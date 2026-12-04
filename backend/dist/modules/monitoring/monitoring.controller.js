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
exports.MonitoringController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const monitoring_service_1 = require("./monitoring.service");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
let MonitoringController = class MonitoringController {
    constructor(monitoringService) {
        this.monitoringService = monitoringService;
    }
    async getCurrentMetrics() {
        const data = await this.monitoringService.getCurrentMetrics();
        return {
            success: true,
            data,
            message: 'Current metrics retrieved successfully',
        };
    }
    async getMetricsHistory(minutes = '60') {
        const parsedMinutes = parseInt(minutes, 10);
        const minutesBack = Math.min(1440, Math.max(1, Number.isFinite(parsedMinutes) ? parsedMinutes : 60));
        const data = await this.monitoringService.getSystemMetrics(minutesBack);
        return {
            success: true,
            data,
            meta: {
                periodMinutes: minutesBack,
                dataPoints: data.length,
            },
            message: 'Metrics history retrieved successfully',
        };
    }
    async getPerformanceSummary(hours = '24') {
        const parsedHours = parseInt(hours, 10);
        const hoursBack = Math.min(168, Math.max(1, Number.isFinite(parsedHours) ? parsedHours : 24));
        const data = await this.monitoringService.getPerformanceSummary(hoursBack);
        return {
            success: true,
            data,
            meta: {
                periodHours: hoursBack,
            },
            message: 'Performance summary retrieved successfully',
        };
    }
    async getErrorTrends(hours = '24') {
        const parsedHours = parseInt(hours, 10);
        const hoursBack = Math.min(168, Math.max(1, Number.isFinite(parsedHours) ? parsedHours : 24));
        const data = await this.monitoringService.getErrorTrends(hoursBack);
        return {
            success: true,
            data,
            meta: {
                periodHours: hoursBack,
                dataPoints: data.length,
            },
            message: 'Error trends retrieved successfully',
        };
    }
    async getUserAnalytics(hours = '24') {
        const parsedHours = parseInt(hours, 10);
        const hoursBack = Math.min(168, Math.max(1, Number.isFinite(parsedHours) ? parsedHours : 24));
        const data = await this.monitoringService.getUserAnalytics(hoursBack);
        return {
            success: true,
            data,
            meta: {
                periodHours: hoursBack,
            },
            message: 'User analytics retrieved successfully',
        };
    }
    async getHealth() {
        const metrics = await this.monitoringService.getCurrentMetrics();
        const isHealthy = metrics.errorRate < 1 && metrics.apiResponseTime < 500;
        return {
            status: isHealthy ? 'healthy' : 'degraded',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            checks: {
                database: metrics.databaseConnections > 0 ? 'ok' : 'error',
                cache: metrics.cacheHitRate > 0 ? 'ok' : 'warning',
                api: metrics.apiResponseTime < 500 ? 'ok' : 'warning',
            },
        };
    }
};
exports.MonitoringController = MonitoringController;
__decorate([
    (0, common_1.Get)('/metrics/current'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get current system metrics' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Current system metrics',
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MonitoringController.prototype, "getCurrentMetrics", null);
__decorate([
    openapi.ApiQuery({ name: "minutes", required: false }),
    (0, common_1.Get)('/metrics/history'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get metrics history' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Metrics history for specified period',
    }),
    __param(0, (0, common_1.Query)('minutes')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MonitoringController.prototype, "getMetricsHistory", null);
__decorate([
    openapi.ApiQuery({ name: "hours", required: false }),
    (0, common_1.Get)('/performance/summary'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get performance summary' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Performance summary with percentiles and uptime',
    }),
    __param(0, (0, common_1.Query)('hours')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MonitoringController.prototype, "getPerformanceSummary", null);
__decorate([
    openapi.ApiQuery({ name: "hours", required: false }),
    (0, common_1.Get)('/errors/trends'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get error trends' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Error trends with count and rate by hour',
    }),
    __param(0, (0, common_1.Query)('hours')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MonitoringController.prototype, "getErrorTrends", null);
__decorate([
    openapi.ApiQuery({ name: "hours", required: false }),
    (0, common_1.Get)('/analytics/users'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get user analytics' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'User analytics including active, new, and returning users',
    }),
    __param(0, (0, common_1.Query)('hours')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MonitoringController.prototype, "getUserAnalytics", null);
__decorate([
    (0, common_1.Get)('/health'),
    (0, swagger_1.ApiOperation)({ summary: 'Health check' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'System health check',
        schema: {
            example: {
                status: 'healthy',
                timestamp: '2026-11-14T10:00:00Z',
                uptime: 86400,
                checks: {
                    database: 'ok',
                    cache: 'ok',
                    api: 'ok',
                },
            },
        },
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MonitoringController.prototype, "getHealth", null);
exports.MonitoringController = MonitoringController = __decorate([
    (0, swagger_1.ApiTags)('Monitoring'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)({ path: 'monitoring', version: '1' }),
    __metadata("design:paramtypes", [monitoring_service_1.MonitoringService])
], MonitoringController);
//# sourceMappingURL=monitoring.controller.js.map