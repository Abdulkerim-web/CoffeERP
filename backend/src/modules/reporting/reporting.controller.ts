import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReportingService } from './reporting.service';
import { AuditService } from '../audit/audit.service';

@Controller('api/v1/reporting')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportingController {
  private readonly logger = new Logger(ReportingController.name);

  constructor(
    private readonly reportingService: ReportingService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Get sales analytics
   * GET /api/v1/reporting/sales-analytics
   */
  @Get('sales-analytics')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.SALES_REP, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async getSalesAnalytics(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('customerId') customerId?: string,
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Sales analytics error:', error);
      return {
        success: false,
        error: 'SALES_ANALYTICS_ERROR',
        message: 'Failed to retrieve sales analytics',
      };
    }
  }

  /**
   * Get inventory analytics
   * GET /api/v1/reporting/inventory-analytics
   */
  @Get('inventory-analytics')
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.GENERAL_MANAGER, UserRole.STORE_KEEPER)
  @HttpCode(HttpStatus.OK)
  async getInventoryAnalytics(@CurrentUser() user?: any) {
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
    } catch (error) {
      this.logger.error('Inventory analytics error:', error);
      return {
        success: false,
        error: 'INVENTORY_ANALYTICS_ERROR',
        message: 'Failed to retrieve inventory analytics',
      };
    }
  }

  /**
   * Get quality analytics
   * GET /api/v1/reporting/quality-analytics
   */
  @Get('quality-analytics')
  @Roles(UserRole.QUALITY_INSPECTOR, UserRole.GENERAL_MANAGER, UserRole.HEAD_ROASTER)
  @HttpCode(HttpStatus.OK)
  async getQualityAnalytics(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Quality analytics error:', error);
      return {
        success: false,
        error: 'QUALITY_ANALYTICS_ERROR',
        message: 'Failed to retrieve quality analytics',
      };
    }
  }

  /**
   * Get financial analytics
   * GET /api/v1/reporting/financial-analytics
   */
  @Get('financial-analytics')
  @Roles(UserRole.ACCOUNTANT, UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getFinancialAnalytics(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Financial analytics error:', error);
      return {
        success: false,
        error: 'FINANCIAL_ANALYTICS_ERROR',
        message: 'Failed to retrieve financial analytics',
      };
    }
  }

  /**
   * Get roasting analytics
   * GET /api/v1/reporting/roasting-analytics
   */
  @Get('roasting-analytics')
  @Roles(UserRole.HEAD_ROASTER, UserRole.OPERATIONS_MANAGER, UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getRoastingAnalytics(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Roasting analytics error:', error);
      return {
        success: false,
        error: 'ROASTING_ANALYTICS_ERROR',
        message: 'Failed to retrieve roasting analytics',
      };
    }
  }

  /**
   * Get custom dashboard data
   * GET /api/v1/reporting/dashboard/:dashboardId
   */
  @Get('dashboard')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getDashboard(
    @Query('dashboardId') dashboardId: string = 'default',
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Dashboard error:', error);
      return {
        success: false,
        error: 'DASHBOARD_ERROR',
        message: 'Failed to retrieve dashboard data',
      };
    }
  }

  /**
   * Export report as CSV
   * POST /api/v1/reporting/export
   */
  @Post('export')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async exportReport(
    @Body() body: { reportType: string; data: any },
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Export error:', error);
      return {
        success: false,
        error: 'EXPORT_ERROR',
        message: 'Failed to export report',
      };
    }
  }

  /**
   * Get dashboard configuration
   * GET /api/v1/reporting/dashboard-config
   */
  @Get('dashboard-config')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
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
        refreshInterval: 300000, // 5 minutes in ms
      },
      message: 'Dashboard configuration retrieved',
    };
  }

  /**
   * Get report templates
   * GET /api/v1/reporting/templates
   */
  @Get('templates')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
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
}
