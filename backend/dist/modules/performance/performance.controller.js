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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const performance_service_1 = require("./performance.service");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
let PerformanceController = class PerformanceController {
    constructor(performanceService) {
        this.performanceService = performanceService;
    }
    async getPerformanceReport() {
        const report = await this.performanceService.generatePerformanceReport();
        return {
            success: true,
            data: report,
            message: 'Performance report generated successfully',
        };
    }
    async getSlowQueries() {
        const queries = await this.performanceService.analyzeSlowQueries();
        return {
            success: true,
            data: {
                queries,
                totalCount: queries.length,
                threshold: '100ms',
            },
            message: 'Slow query analysis completed',
        };
    }
    async getIndexRecommendations() {
        const recommendations = await this.performanceService.recommendIndexes();
        return {
            success: true,
            data: {
                recommendations,
                count: recommendations.length,
                highPriority: recommendations.filter((r) => r.priority === 'HIGH').length,
            },
            message: 'Index recommendations generated',
        };
    }
    async getCacheAnalysis() {
        const optimizations = await this.performanceService.analyzeCachePerformance();
        return {
            success: true,
            data: {
                optimizations,
                count: optimizations.length,
            },
            message: 'Cache analysis completed',
        };
    }
    async getDatabaseAnalysis() {
        const optimizations = await this.performanceService.analyzeDatabasePerformance();
        return {
            success: true,
            data: {
                optimizations,
                count: optimizations.length,
            },
            message: 'Database analysis completed',
        };
    }
    async getApiAnalysis() {
        const optimizations = await this.performanceService.analyzeApiPerformance();
        return {
            success: true,
            data: {
                optimizations,
                count: optimizations.length,
            },
            message: 'API analysis completed',
        };
    }
    async getQueryOptimizations() {
        const optimizations = await this.performanceService.getQueryOptimizations();
        return {
            success: true,
            data: {
                optimizations,
            },
            message: 'Query optimization recommendations provided',
        };
    }
    async getN1Detection() {
        const issues = await this.performanceService.detectN1Queries();
        return {
            success: true,
            data: {
                issues,
            },
            message: 'N+1 query detection completed',
        };
    }
    async getPerformanceTuningGuide() {
        const guide = await this.performanceService.getPerformanceTuningGuide();
        return {
            success: true,
            data: {
                guide,
            },
            message: 'Performance tuning guide retrieved',
        };
    }
    async getResourceUtilization() {
        const resources = await this.performanceService.getResourceUtilization();
        return {
            success: true,
            data: resources,
            message: 'Resource utilization retrieved',
        };
    }
};
exports.PerformanceController = PerformanceController;
__decorate([
    (0, common_1.Get)('/report'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get comprehensive performance report' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getPerformanceReport", null);
__decorate([
    (0, common_1.Get)('/queries/slow'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Analyze slow queries' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getSlowQueries", null);
__decorate([
    (0, common_1.Get)('/indexes/recommendations'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get missing index recommendations' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getIndexRecommendations", null);
__decorate([
    (0, common_1.Get)('/cache/analysis'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Analyze cache performance' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getCacheAnalysis", null);
__decorate([
    (0, common_1.Get)('/database/analysis'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Analyze database performance' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getDatabaseAnalysis", null);
__decorate([
    (0, common_1.Get)('/api/analysis'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Analyze API performance' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getApiAnalysis", null);
__decorate([
    (0, common_1.Get)('/queries/optimization'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get query optimization recommendations' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getQueryOptimizations", null);
__decorate([
    (0, common_1.Get)('/queries/n1-detection'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Detect N+1 query patterns' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getN1Detection", null);
__decorate([
    (0, common_1.Get)('/tuning-guide'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get performance tuning guide' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getPerformanceTuningGuide", null);
__decorate([
    (0, common_1.Get)('/resources'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get current resource utilization' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PerformanceController.prototype, "getResourceUtilization", null);
exports.PerformanceController = PerformanceController = __decorate([
    (0, swagger_1.ApiTags)('Performance'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)({ path: 'performance', version: '1' }),
    __metadata("design:paramtypes", [performance_service_1.PerformanceService])
], PerformanceController);
//# sourceMappingURL=performance.controller.js.map