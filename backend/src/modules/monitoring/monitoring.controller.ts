import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { MonitoringService } from './monitoring.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Monitoring')
@ApiBearerAuth()
@Controller({ path: 'monitoring', version: '1' })
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  /**
   * Get current system metrics snapshot
   */
  @Get('/metrics/current')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get current system metrics' })
  @ApiResponse({
    status: 200,
    description: 'Current system metrics',
  })
  async getCurrentMetrics(): Promise<any> {
    const data = await this.monitoringService.getCurrentMetrics();
    return {
      success: true,
      data,
      message: 'Current metrics retrieved successfully',
    };
  }

  /**
   * Get metrics history for specified period
   */
  @Get('/metrics/history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get metrics history' })
  @ApiResponse({
    status: 200,
    description: 'Metrics history for specified period',
  })
  async getMetricsHistory(
    @Query('minutes') minutes: string = '60',
  ): Promise<any> {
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

  /**
   * Get performance summary for specified period
   */
  @Get('/performance/summary')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get performance summary' })
  @ApiResponse({
    status: 200,
    description: 'Performance summary with percentiles and uptime',
  })
  async getPerformanceSummary(
    @Query('hours') hours: string = '24',
  ): Promise<any> {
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

  /**
   * Get error trends for specified period
   */
  @Get('/errors/trends')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get error trends' })
  @ApiResponse({
    status: 200,
    description: 'Error trends with count and rate by hour',
  })
  async getErrorTrends(
    @Query('hours') hours: string = '24',
  ): Promise<any> {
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

  /**
   * Get user analytics for specified period
   */
  @Get('/analytics/users')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get user analytics' })
  @ApiResponse({
    status: 200,
    description: 'User analytics including active, new, and returning users',
  })
  async getUserAnalytics(
    @Query('hours') hours: string = '24',
  ): Promise<any> {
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

  /**
   * Health check endpoint (public, no auth required)
   */
  @Get('/health')
  @ApiOperation({ summary: 'Health check' })
  @ApiResponse({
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
  })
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
}
