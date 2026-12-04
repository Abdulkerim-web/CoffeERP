import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Query } from '@nestjs/common';
import { AlertsService } from './alerts.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CreateAlertRuleDto, UpdateAlertRuleDto } from './dto/alerts.dto';

@Controller({ path: 'alerts', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlertsController {
  constructor(
    private readonly alertsService: AlertsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('rules')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async getAllRules() {
    const rules = await this.prisma.alertRule.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: rules,
      message: 'Alert rules retrieved successfully',
    };
  }

  @Get('rules/:id')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async getRule(@Param('id') id: string) {
    const rule = await this.prisma.alertRule.findUnique({
      where: { id },
    });

    return {
      success: true,
      data: rule,
      message: 'Alert rule retrieved successfully',
    };
  }

  @Post('rules')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async createRule(@Body() createDto: CreateAlertRuleDto) {
    const rule = await this.prisma.alertRule.create({
      data: {
        ...createDto,
        recipientRoles: createDto.recipientRoles ?? ['GENERAL_MANAGER'],
        recipientEmails: createDto.recipientEmails ?? [],
      },
    });

    return {
      success: true,
      data: rule,
      message: 'Alert rule created successfully',
    };
  }

  @Patch('rules/:id')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async updateRule(@Param('id') id: string, @Body() updateDto: UpdateAlertRuleDto) {
    const rule = await this.prisma.alertRule.update({
      where: { id },
      data: updateDto,
    });

    return {
      success: true,
      data: rule,
      message: 'Alert rule updated successfully',
    };
  }

  @Delete('rules/:id')
  @Roles('GENERAL_MANAGER')
  async deleteRule(@Param('id') id: string) {
    await this.prisma.alertRule.delete({
      where: { id },
    });

    return {
      success: true,
      message: 'Alert rule deleted successfully',
    };
  }

  @Get('history')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT')
  async getHistory(@Query() query: PaginationDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [history, total] = await Promise.all([
      this.prisma.alertHistory.findMany({
        orderBy: { triggeredAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.alertHistory.count(),
    ]);

    return {
      success: true,
      data: history,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      message: 'Alert history retrieved successfully',
    };
  }

  @Post('trigger/low-stock')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async triggerLowStockCheck() {
    await this.alertsService.checkLowStockAlerts();

    return {
      success: true,
      message: 'Low stock alert check triggered successfully',
    };
  }

  @Post('trigger/overdue-invoices')
  @Roles('GENERAL_MANAGER', 'ACCOUNTANT')
  async triggerOverdueInvoiceCheck() {
    await this.alertsService.checkOverdueInvoices();

    return {
      success: true,
      message: 'Overdue invoice alert check triggered successfully',
    };
  }

  @Post('trigger/maintenance-due')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async triggerMaintenanceCheck() {
    await this.alertsService.checkMaintenanceDue();

    return {
      success: true,
      message: 'Maintenance due alert check triggered successfully',
    };
  }
}
