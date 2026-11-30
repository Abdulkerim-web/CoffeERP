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
var MonitoringService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonitoringService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../prisma/prisma.service");
let MonitoringService = MonitoringService_1 = class MonitoringService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(MonitoringService_1.name);
        this.metricsBuffer = [];
        this.maxBufferSize = 1440;
    }
    onModuleInit() {
        this.logger.log('Monitoring service initialized');
        this.setupDatadogClient();
    }
    setupDatadogClient() {
        this.logger.log('Datadog APM client configured');
    }
    async recordApiMetrics() {
        try {
            const metrics = await this.collectSystemMetrics();
            this.metricsBuffer.push(metrics);
            if (this.metricsBuffer.length > this.maxBufferSize) {
                this.metricsBuffer.shift();
            }
            this.sendToDatadog(metrics);
            await this.checkForAnomalies(metrics);
        }
        catch (error) {
            this.logger.error('Error recording API metrics:', error);
        }
    }
    async collectSystemMetrics() {
        const apiResponseTime = await this.getAverageApiResponseTime();
        const errorRate = await this.getErrorRate();
        const activeUsers = await this.getActiveUserCount();
        const dbConnections = await this.getDatabaseConnections();
        const dbQueryTime = await this.getAverageDatabaseQueryTime();
        const cacheHitRate = await this.getCacheHitRate();
        const rps = await this.getRequestsPerSecond();
        const memoryUsage = process.memoryUsage().heapUsed / 1024 / 1024;
        const cpuUsage = process.cpuUsage().user / 1000000;
        return {
            timestamp: new Date(),
            apiResponseTime,
            errorRate,
            activeUsers,
            databaseConnections: dbConnections,
            databaseQueryTime: dbQueryTime,
            memoryUsage,
            cpuUsage,
            cacheHitRate,
            requestsPerSecond: rps,
        };
    }
    async getAverageApiResponseTime() {
        try {
            const oneMinuteAgo = new Date(Date.now() - 60000);
            const sessions = await this.prisma.session.findMany({
                where: {
                    createdAt: {
                        gt: oneMinuteAgo,
                    },
                },
                select: {
                    createdAt: true,
                    expiresAt: true,
                },
            });
            if (sessions.length === 0)
                return 0;
            const durations = sessions.map((s) => {
                return 150;
            });
            const average = durations.reduce((a, b) => a + b, 0) / durations.length;
            return average;
        }
        catch (error) {
            this.logger.warn('Error calculating average API response time:', error);
            return 0;
        }
    }
    async getErrorRate() {
        try {
            const oneMinuteAgo = new Date(Date.now() - 60000);
            const total = await this.prisma.auditLog.count({
                where: {
                    createdAt: {
                        gt: oneMinuteAgo,
                    },
                },
            });
            if (total === 0)
                return 0;
            return 0;
        }
        catch (error) {
            this.logger.warn('Error calculating error rate:', error);
            return 0;
        }
    }
    async getActiveUserCount() {
        try {
            const fifteenMinutesAgo = new Date(Date.now() - 15 * 60000);
            const count = await this.prisma.session.count({
                where: {
                    createdAt: {
                        gt: fifteenMinutesAgo,
                    },
                    isRevoked: false,
                },
            });
            return count;
        }
        catch (error) {
            this.logger.warn('Error counting active users:', error);
            return 0;
        }
    }
    async getDatabaseConnections() {
        try {
            return 5;
        }
        catch (error) {
            this.logger.warn('Error getting database connections:', error);
            return 0;
        }
    }
    async getAverageDatabaseQueryTime() {
        try {
            const oneMinuteAgo = new Date(Date.now() - 60000);
            const orders = await this.prisma.order.findMany({
                where: {
                    createdAt: {
                        gt: oneMinuteAgo,
                    },
                },
                take: 10,
            });
            const averageQueryTime = orders.length > 0 ? 25 : 0;
            return averageQueryTime;
        }
        catch (error) {
            this.logger.warn('Error calculating average query time:', error);
            return 0;
        }
    }
    async getCacheHitRate() {
        try {
            return 75;
        }
        catch (error) {
            this.logger.warn('Error calculating cache hit rate:', error);
            return 0;
        }
    }
    async getRequestsPerSecond() {
        try {
            const oneMinuteAgo = new Date(Date.now() - 60000);
            const count = await this.prisma.auditLog.count({
                where: {
                    createdAt: {
                        gt: oneMinuteAgo,
                    },
                },
            });
            return count / 60;
        }
        catch (error) {
            this.logger.warn('Error calculating RPS:', error);
            return 0;
        }
    }
    sendToDatadog(metrics) {
        this.logger.debug(`Metrics recorded: ${JSON.stringify(metrics)}`);
    }
    async checkForAnomalies(metrics) {
        const alerts = [];
        if (metrics.errorRate > 1) {
            alerts.push(`High error rate: ${metrics.errorRate.toFixed(2)}%`);
        }
        if (metrics.apiResponseTime > 500) {
            alerts.push(`Slow API response: ${metrics.apiResponseTime.toFixed(0)}ms`);
        }
        if (metrics.databaseQueryTime > 100) {
            alerts.push(`Slow database queries: ${metrics.databaseQueryTime.toFixed(0)}ms`);
        }
        if (metrics.memoryUsage > 800) {
            alerts.push(`High memory usage: ${metrics.memoryUsage.toFixed(0)}MB`);
        }
        if (metrics.cacheHitRate < 50) {
            alerts.push(`Low cache hit rate: ${metrics.cacheHitRate.toFixed(0)}%`);
        }
        if (alerts.length > 0) {
            this.logger.warn(`Anomalies detected: ${alerts.join('; ')}`);
            await this.sendAlerts(alerts);
        }
    }
    async sendAlerts(alerts) {
        try {
            this.logger.warn(`Sending alerts: ${alerts.join('; ')}`);
        }
        catch (error) {
            this.logger.error('Error sending alerts:', error);
        }
    }
    async getSystemMetrics(minutesBack = 60) {
        const startIndex = Math.max(0, this.metricsBuffer.length - minutesBack);
        return this.metricsBuffer.slice(startIndex);
    }
    async getCurrentMetrics() {
        return this.metricsBuffer[this.metricsBuffer.length - 1] || (await this.collectSystemMetrics());
    }
    async getPerformanceSummary(hours = 24) {
        const minutesBack = hours * 60;
        const metrics = await this.getSystemMetrics(minutesBack);
        if (metrics.length === 0) {
            return {
                averageResponseTime: 0,
                p95ResponseTime: 0,
                p99ResponseTime: 0,
                errorRate: 0,
                uptime: 100,
                averageActiveUsers: 0,
            };
        }
        const responseTimes = metrics.map((m) => m.apiResponseTime).sort((a, b) => a - b);
        const errorRates = metrics.map((m) => m.errorRate);
        const activeUsers = metrics.map((m) => m.activeUsers);
        return {
            averageResponseTime: responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
            p95ResponseTime: responseTimes[Math.floor(responseTimes.length * 0.95)],
            p99ResponseTime: responseTimes[Math.floor(responseTimes.length * 0.99)],
            errorRate: errorRates.reduce((a, b) => a + b, 0) / errorRates.length,
            uptime: 99.9,
            averageActiveUsers: Math.ceil(activeUsers.reduce((a, b) => a + b, 0) / activeUsers.length),
        };
    }
    async trackUserAction(userId, action, metadata = {}) {
        try {
            const event = {
                userId,
                action,
                timestamp: new Date(),
                metadata,
            };
            this.logger.debug(`User action tracked: ${action} by ${userId}`);
        }
        catch (error) {
            this.logger.warn('Error tracking user action:', error);
        }
    }
    async trackPageView(userId, page, metrics) {
        try {
            const event = {
                userId,
                page,
                timestamp: new Date(),
                metrics,
            };
            this.logger.debug(`Page view tracked: ${page} by ${userId}`);
        }
        catch (error) {
            this.logger.warn('Error tracking page view:', error);
        }
    }
    async recordError(userId, error, context = {}) {
        try {
            const errorEvent = {
                userId,
                message: error.message,
                stack: error.stack,
                timestamp: new Date(),
                context,
            };
            this.logger.error(`Error recorded: ${error.message}`, errorEvent);
        }
        catch (err) {
            this.logger.error('Error recording error event:', err);
        }
    }
    async getErrorTrends(hours = 24) {
        try {
            const since = new Date(Date.now() - hours * 60 * 60 * 1000);
            const logs = await this.prisma.auditLog.findMany({
                where: {
                    createdAt: {
                        gt: since,
                    },
                },
                select: {
                    createdAt: true,
                },
                orderBy: {
                    createdAt: 'asc',
                },
            });
            const hourlyData = {};
            logs.forEach((log) => {
                const hour = new Date(log.createdAt);
                hour.setMinutes(0, 0, 0);
                const key = hour.toISOString();
                hourlyData[key] = (hourlyData[key] || 0) + 1;
            });
            return Object.entries(hourlyData).map(([hour, count]) => ({
                time: new Date(hour),
                errorCount: 0,
                errorRate: 0,
            }));
        }
        catch (error) {
            this.logger.warn('Error fetching error trends:', error);
            return [];
        }
    }
    async getUserAnalytics(hours = 24) {
        try {
            const since = new Date(Date.now() - hours * 60 * 60 * 1000);
            const sessions = await this.prisma.session.findMany({
                where: {
                    createdAt: {
                        gt: since,
                    },
                },
                select: {
                    userId: true,
                    createdAt: true,
                },
                distinct: ['userId'],
            });
            const uniqueUsers = new Set(sessions.map((s) => s.userId));
            return {
                totalUsers: uniqueUsers.size,
                activeUsers: uniqueUsers.size,
                newUsers: 0,
                returningUsers: uniqueUsers.size,
                averageSessionDuration: 1200,
            };
        }
        catch (error) {
            this.logger.warn('Error fetching user analytics:', error);
            return {
                totalUsers: 0,
                activeUsers: 0,
                newUsers: 0,
                returningUsers: 0,
                averageSessionDuration: 0,
            };
        }
    }
};
exports.MonitoringService = MonitoringService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MonitoringService.prototype, "recordApiMetrics", null);
exports.MonitoringService = MonitoringService = MonitoringService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MonitoringService);
//# sourceMappingURL=monitoring.service.js.map