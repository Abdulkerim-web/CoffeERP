export class SystemMetricsDto {
  timestamp: Date;
  apiResponseTime: number;
  errorRate: number;
  activeUsers: number;
  databaseConnections: number;
  databaseQueryTime: number;
  memoryUsage: number;
  cpuUsage: number;
  cacheHitRate: number;
  requestsPerSecond: number;
}

export class PerformanceSummaryDto {
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  errorRate: number;
  uptime: number;
  averageActiveUsers: number;
}

export class ErrorTrendDto {
  time: Date;
  errorCount: number;
  errorRate: number;
}

export class UserAnalyticsDto {
  totalUsers: number;
  activeUsers: number;
  newUsers: number;
  returningUsers: number;
  averageSessionDuration: number;
}
