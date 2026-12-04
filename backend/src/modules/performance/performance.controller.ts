import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { PerformanceService } from './performance.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Performance')
@ApiBearerAuth()
@Controller({ path: 'performance', version: '1' })
export class PerformanceController {
  constructor(private readonly performanceService: PerformanceService) {}

  /**
   * Get comprehensive performance report
   */
  @Get('/report')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Get comprehensive performance report' })
  async getPerformanceReport(): Promise<any> {
    const report = await this.performanceService.generatePerformanceReport();

    return {
      success: true,
      data: report,
      message: 'Performance report generated successfully',
    };
  }

  /**
   * Get slow queries analysis
   */
  @Get('/queries/slow')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Analyze slow queries' })
  async getSlowQueries(): Promise<any> {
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

  /**
   * Get index recommendations
   */
  @Get('/indexes/recommendations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Get missing index recommendations' })
  async getIndexRecommendations(): Promise<any> {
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

  /**
   * Get cache performance analysis
   */
  @Get('/cache/analysis')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Analyze cache performance' })
  async getCacheAnalysis(): Promise<any> {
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

  /**
   * Get database performance analysis
   */
  @Get('/database/analysis')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Analyze database performance' })
  async getDatabaseAnalysis(): Promise<any> {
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

  /**
   * Get API performance analysis
   */
  @Get('/api/analysis')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Analyze API performance' })
  async getApiAnalysis(): Promise<any> {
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

  /**
   * Get query optimization recommendations
   */
  @Get('/queries/optimization')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Get query optimization recommendations' })
  async getQueryOptimizations(): Promise<any> {
    const optimizations = await this.performanceService.getQueryOptimizations();

    return {
      success: true,
      data: {
        optimizations,
      },
      message: 'Query optimization recommendations provided',
    };
  }

  /**
   * Get N+1 query detection
   */
  @Get('/queries/n1-detection')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Detect N+1 query patterns' })
  async getN1Detection(): Promise<any> {
    const issues = await this.performanceService.detectN1Queries();

    return {
      success: true,
      data: {
        issues,
      },
      message: 'N+1 query detection completed',
    };
  }

  /**
   * Get performance tuning guide
   */
  @Get('/tuning-guide')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Get performance tuning guide' })
  async getPerformanceTuningGuide(): Promise<any> {
    const guide = await this.performanceService.getPerformanceTuningGuide();

    return {
      success: true,
      data: {
        guide,
      },
      message: 'Performance tuning guide retrieved',
    };
  }

  /**
   * Get resource utilization metrics
   */
  @Get('/resources')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get current resource utilization' })
  async getResourceUtilization(): Promise<any> {
    const resources = await this.performanceService.getResourceUtilization();

    return {
      success: true,
      data: resources,
      message: 'Resource utilization retrieved',
    };
  }
}
