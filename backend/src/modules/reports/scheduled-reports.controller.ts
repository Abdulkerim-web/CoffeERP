import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ScheduledReportsService } from './scheduled-reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CreateScheduledReportDto, UpdateScheduledReportDto } from './dto/scheduled-reports.dto';

@Controller({ path: 'scheduled-reports', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class ScheduledReportsController {
  constructor(
    private readonly scheduledReportsService: ScheduledReportsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT')
  async getAllScheduledReports() {
    const reports = await this.prisma.scheduledReport.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: reports,
      message: 'Scheduled reports retrieved successfully',
    };
  }

  // Static sub-route MUST appear before :id so Nest/Express never treats 'history' as an ID.
  @Get('history/all')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT')
  async getReportHistory(@Query() query: PaginationDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [history, total] = await Promise.all([
      this.prisma.reportHistory.findMany({
        orderBy: { generatedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.reportHistory.count(),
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
      message: 'Report history retrieved successfully',
    };
  }

  @Get(':id')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT')
  async getScheduledReport(@Param('id') id: string) {
    const report = await this.prisma.scheduledReport.findUnique({
      where: { id },
    });

    return {
      success: true,
      data: report,
      message: 'Scheduled report retrieved successfully',
    };
  }

  @Post()
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async createScheduledReport(@Body() createDto: CreateScheduledReportDto) {
    const report = await this.prisma.scheduledReport.create({
      data: createDto,
    });

    return {
      success: true,
      data: report,
      message: 'Scheduled report created successfully',
    };
  }

  @Patch(':id')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER')
  async updateScheduledReport(
    @Param('id') id: string,
    @Body() updateDto: UpdateScheduledReportDto,
  ) {
    const report = await this.prisma.scheduledReport.update({
      where: { id },
      data: updateDto,
    });

    return {
      success: true,
      data: report,
      message: 'Scheduled report updated successfully',
    };
  }

  @Delete(':id')
  @Roles('GENERAL_MANAGER')
  async deleteScheduledReport(@Param('id') id: string) {
    await this.prisma.scheduledReport.delete({
      where: { id },
    });

    return {
      success: true,
      message: 'Scheduled report deleted successfully',
    };
  }

  @Post(':id/generate')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT')
  async generateNow(@Param('id') id: string) {
    await this.scheduledReportsService.generateAndSendReport(id);

    return {
      success: true,
      message: 'Report generation initiated successfully',
    };
  }
}
