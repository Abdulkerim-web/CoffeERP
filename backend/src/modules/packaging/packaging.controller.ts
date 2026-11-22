import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { PackagingService } from './packaging.service';
import { CreatePackagingJobDto } from './dto/create-packaging-job.dto';
import { CompletePackagingJobDto } from './dto/complete-packaging-job.dto';
import { ReplenishMaterialDto } from './dto/replenish-material.dto';
import { RoastLevel } from '@prisma/client';

@ApiTags('Packaging')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'packaging', version: '1' })
export class PackagingController {
  constructor(private readonly svc: PackagingService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get overall packaging operations, materials, and finished goods statistics' })
  async stats() {
    const data = await this.svc.getStats();
    return { success: true, data, message: 'Packaging statistics retrieved' };
  }

  @Get('package-sizes')
  @ApiOperation({ summary: 'Get active packaging sizes (500g, 1kg, 2kg, 5kg)' })
  async sizes() {
    const data = await this.svc.getPackageSizes();
    return { success: true, data, message: 'Package sizes retrieved' };
  }

  @Get('materials')
  @ApiOperation({ summary: 'Get packaging materials inventory (Transparent plastic and Standard packaging)' })
  async materials() {
    const data = await this.svc.getPackagingMaterials();
    return { success: true, data, message: 'Packaging materials inventory retrieved' };
  }

  @Post('materials/:id/replenish')
  @ApiOperation({ summary: 'Replenish packaging material stock' })
  async replenishMaterial(
    @Param('id') id: string,
    @Body() dto: ReplenishMaterialDto,
  ) {
    const data = await this.svc.replenishPackagingMaterial(id, dto);
    return { success: true, data, message: 'Packaging material stock replenished successfully' };
  }

  @Get('eligible-bulk-lots')
  @ApiOperation({ summary: 'Get eligible bulk coffee lots (ROASTED or GROUND) for packaging' })
  async getEligibleLots(
    @Query('productForm') productForm: 'WHOLE_BEAN' | 'GROUND',
    @Query('originId') originId?: string,
    @Query('roastLevel') roastLevel?: RoastLevel,
  ) {
    const data = await this.svc.getEligibleBulkLots(productForm || 'WHOLE_BEAN', originId, roastLevel);
    return { success: true, data, message: 'Eligible bulk coffee lots retrieved' };
  }

  @Get()
  @ApiOperation({ summary: 'List packaging jobs with optional filters' })
  async findAll(
    @Query() query: PaginationDto & { status?: string; productForm?: string; originId?: string; roastLevel?: RoastLevel },
  ) {
    return this.svc.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get packaging job detail with source lots and finished goods output' })
  async findOne(@Param('id') id: string) {
    const data = await this.svc.findOne(id);
    return { success: true, data, message: 'Packaging job retrieved' };
  }

  @Get(':id/traceability')
  @ApiOperation({ summary: 'Get 5-tier production traceability genealogy for packaging job' })
  async getTraceability(@Param('id') id: string) {
    const data = await this.svc.getTraceability(id);
    return { success: true, data, message: '5-tier traceability genealogy retrieved' };
  }

  @Post()
  @ApiOperation({ summary: 'Create and schedule packaging job with atomic bulk coffee reservation' })
  async create(
    @Body() dto: CreatePackagingJobDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.svc.create(dto, userId);
    return { success: true, data, message: 'Packaging job scheduled and bulk coffee reserved successfully' };
  }

  @Post(':id/start')
  @ApiOperation({ summary: 'Start a packaging job (transition to IN_PROGRESS)' })
  async startJob(
    @Param('id') id: string,
    @Body('notes') notes?: string,
  ) {
    const data = await this.svc.startJob(id, notes);
    return { success: true, data, message: 'Packaging job started' };
  }

  @Put(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete packaging job: deduct bulk coffee & materials, record loss/yield, and register finished goods lot' })
  async complete(
    @Param('id') id: string,
    @Body() dto: CompletePackagingJobDto,
  ) {
    const data = await this.svc.complete(id, dto);
    return { success: true, data, message: 'Packaging job completed and finished goods lot registered' };
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel packaging job and release reserved bulk coffee inventory' })
  async cancel(
    @Param('id') id: string,
  ) {
    const data = await this.svc.cancel(id);
    return { success: true, data, message: 'Packaging job cancelled and reserved stock released' };
  }
}
