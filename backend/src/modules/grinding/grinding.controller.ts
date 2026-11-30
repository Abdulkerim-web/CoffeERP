import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole, RoastLevel } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { GrindingService } from './grinding.service';
import { CreateGrindingJobDto } from './dto/create-grinding-job.dto';
import { StartGrindingJobDto } from './dto/start-grinding-job.dto';
import { CompleteGrindingJobDto } from './dto/complete-grinding-job.dto';

@ApiTags('Grinding')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(
  UserRole.GENERAL_MANAGER,
  UserRole.OPERATIONS_MANAGER,
  UserRole.HEAD_ROASTER,
  UserRole.STORE_KEEPER,
  UserRole.INVENTORY_MANAGER,
)
@Controller({ path: 'grinding', version: '1' })
export class GrindingController {
  constructor(private readonly svc: GrindingService) { }

  @Get('stats')
  @ApiOperation({ summary: 'Get overall grinding production, yield and loss statistics' })
  async getStats() {
    const data = await this.svc.getStats();
    return { success: true, data, message: 'Grinding statistics retrieved' };
  }

  @Get('eligible-lots')
  @ApiOperation({ summary: 'Get eligible active roasted coffee lots for grinding (strictly filtered by origin and roast level)' })
  async getEligibleLots(
    @Query('originId') originId?: string,
    @Query('roastLevel') roastLevel?: RoastLevel,
  ) {
    const data = await this.svc.getEligibleRoastedLots(originId, roastLevel);
    return { success: true, data, message: 'Eligible roasted coffee lots retrieved' };
  }

  @Get()
  @ApiOperation({ summary: 'List grinding jobs with optional filters' })
  async findAll(
    @Query() query: PaginationDto & { status?: string; originId?: string; roastLevel?: RoastLevel; grindSize?: string },
  ) {
    return this.svc.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get grinding job detail with source lots and output ground lot' })
  async findOne(@Param('id') id: string) {
    const data = await this.svc.findOne(id);
    return { success: true, data, message: 'Grinding job retrieved' };
  }

  @Get(':id/traceability')
  @ApiOperation({ summary: 'Get complete 5-tier traceability genealogy for a grinding job' })
  async getTraceability(@Param('id') id: string) {
    const data = await this.svc.getTraceability(id);
    return { success: true, data, message: '5-tier traceability genealogy retrieved' };
  }

  @Post()
  @ApiOperation({ summary: 'Create and schedule a grinding job with atomic stock reservation across source roasted lots' })
  async create(@Body() dto: CreateGrindingJobDto, @CurrentUser('id') userId: string) {
    const data = await this.svc.create(dto, userId);
    return { success: true, data, message: 'Grinding job scheduled and roasted inventory reserved successfully' };
  }

  @Post(':id/start')
  @ApiOperation({ summary: 'Start a grinding job (transition to IN_PROGRESS)' })
  async startJob(
    @Param('id') id: string,
    @Body() dto: StartGrindingJobDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.svc.startJob(id, dto, userId);
    return { success: true, data, message: 'Grinding job started' };
  }

  @Put(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete grinding job: record physical output, compute yield/loss, deduct roasted stock, and create ground coffee lot' })
  async completeJob(
    @Param('id') id: string,
    @Body() dto: CompleteGrindingJobDto,
  ) {
    const data = await this.svc.completeJob(id, dto);
    return { success: true, data, message: 'Grinding job completed and ground coffee registered in inventory' };
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel grinding job and release reserved roasted coffee stock' })
  async cancelJob(@Param('id') id: string) {
    const data = await this.svc.cancelJob(id);
    return { success: true, data, message: 'Grinding job cancelled and reserved stock released' };
  }
}

