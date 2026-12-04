import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuditAction, UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditService } from '../audit/audit.service';
import { DashboardQueryDto, ExportReportDto, ReportingFilterDto } from './dto/reporting.dto';
import { ReportingService } from './reporting.service';

@Controller({ path: 'reporting', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportingController {
  constructor(
    private readonly reportingService: ReportingService,
    private readonly auditService: AuditService,
  ) {}

  @Get('sales-analytics')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.SALES_REP, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async getSalesAnalytics(@Query() query: ReportingFilterDto) {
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

  @Get('inventory-analytics')
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.STORE_KEEPER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async getInventoryAnalytics() {
    const data = await this.reportingService.getInventoryAnalytics();
    return {
      success: true,
      data,
      message: 'Inventory analytics retrieved successfully',
    };
  }

  @Get('quality-analytics')
  @Roles(UserRole.QUALITY_INSPECTOR, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.HEAD_ROASTER)
  @HttpCode(HttpStatus.OK)
  async getQualityAnalytics(@Query() query: ReportingFilterDto) {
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

  @Get('financial-analytics')
  @Roles(UserRole.ACCOUNTANT, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getFinancialAnalytics(@Query() query: ReportingFilterDto) {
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

  @Get('roasting-analytics')
  @Roles(UserRole.HEAD_ROASTER, UserRole.OPERATIONS_MANAGER, UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getRoastingAnalytics(@Query() query: ReportingFilterDto) {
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

  @Get('dashboard')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async getDashboard(@Query() query: DashboardQueryDto) {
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

  @Post('export')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async exportReport(
    @Body() body: ExportReportDto,
    @CurrentUser('id') userId?: string,
  ) {
    const csv = await this.reportingService.exportReportCsv(body.reportType, body.data, {
      fromDate: body.fromDate ? new Date(body.fromDate) : undefined,
      toDate: body.toDate ? new Date(body.toDate) : undefined,
    });

    await this.auditService.log({
      userId,
      action: AuditAction.EXPORT,
      entityType: 'reporting',
      notes: JSON.stringify({ reportType: body.reportType }),
    });

    return {
      success: true,
      data: { csv, filename: `report-${body.reportType}-${Date.now()}.csv` },
      message: 'Report exported successfully',
    };
  }

  @Get('dashboard-config')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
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
        refreshInterval: 300000,
      },
      message: 'Dashboard configuration retrieved',
    };
  }

  @Get('templates')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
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
}
