"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserAnalyticsDto = exports.ErrorTrendDto = exports.PerformanceSummaryDto = exports.SystemMetricsDto = void 0;
const openapi = require("@nestjs/swagger");
class SystemMetricsDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { timestamp: { required: true, type: () => Date }, apiResponseTime: { required: true, type: () => Number }, errorRate: { required: true, type: () => Number }, activeUsers: { required: true, type: () => Number }, databaseConnections: { required: true, type: () => Number }, databaseQueryTime: { required: true, type: () => Number }, memoryUsage: { required: true, type: () => Number }, cpuUsage: { required: true, type: () => Number }, cacheHitRate: { required: true, type: () => Number }, requestsPerSecond: { required: true, type: () => Number } };
    }
}
exports.SystemMetricsDto = SystemMetricsDto;
class PerformanceSummaryDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { averageResponseTime: { required: true, type: () => Number }, p95ResponseTime: { required: true, type: () => Number }, p99ResponseTime: { required: true, type: () => Number }, errorRate: { required: true, type: () => Number }, uptime: { required: true, type: () => Number }, averageActiveUsers: { required: true, type: () => Number } };
    }
}
exports.PerformanceSummaryDto = PerformanceSummaryDto;
class ErrorTrendDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { time: { required: true, type: () => Date }, errorCount: { required: true, type: () => Number }, errorRate: { required: true, type: () => Number } };
    }
}
exports.ErrorTrendDto = ErrorTrendDto;
class UserAnalyticsDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { totalUsers: { required: true, type: () => Number }, activeUsers: { required: true, type: () => Number }, newUsers: { required: true, type: () => Number }, returningUsers: { required: true, type: () => Number }, averageSessionDuration: { required: true, type: () => Number } };
    }
}
exports.UserAnalyticsDto = UserAnalyticsDto;
//# sourceMappingURL=system-metrics.dto.js.map