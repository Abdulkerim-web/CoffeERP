import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';

@ApiTags('Reports')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'reports', version: '1' })
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get all KPIs for the manager dashboard' })
  async dashboard() {
    const data = await this.reportsService.getDashboardKpis();
    return { success: true, data, message: 'Dashboard data loaded' };
  }

  @Get('sales')
  @ApiOperation({ summary: 'Sales report with date range' })
  async sales(@Query('from') from: string, @Query('to') to: string) {
    const data = await this.reportsService.getSalesReport(
      from ? new Date(from) : new Date(new Date().setDate(1)),
      to ? new Date(to) : new Date(),
    );
    return { success: true, data, message: 'Sales report generated' };
  }

  @Get('inventory')
  @ApiOperation({ summary: 'Current inventory status report' })
  async inventory() {
    const data = await this.reportsService.getInventoryReport();
    return { success: true, data, message: 'Inventory report generated' };
  }

  @Get('revenue-trend')
  @ApiOperation({ summary: '12-month revenue trend' })
  async revenueTrend() {
    const data = await this.reportsService.getMonthlyRevenueTrend();
    return { success: true, data, message: 'Revenue trend generated' };
  }

  @Get('coffee-sales-breakdown')
  @ApiOperation({ summary: 'Sales volume and revenue breakdown by origin, category, roast, form, and packaging' })
  async coffeeSalesBreakdown(@Query('from') from?: string, @Query('to') to?: string) {
    const data = await this.reportsService.getCoffeeSalesBreakdown(
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
    return { success: true, data, message: 'Coffee sales breakdown generated' };
  }
}
