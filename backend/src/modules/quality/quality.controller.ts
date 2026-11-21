import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { QualityService } from './quality.service';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { CreateCuppingDto } from './dto/create-cupping.dto';
import { SubmitCuppingScoreDto } from './dto/submit-cupping-score.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Quality')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'quality', version: '1' })
export class QualityController {
  constructor(private readonly qualityService: QualityService) {}

  @Post('inspections')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'Create a new quality inspection' })
  async createInspection(@Body() dto: CreateInspectionDto, @Request() req: any) {
    const data = await this.qualityService.createInspection(dto, req.user.id);
    return { success: true, data, message: 'Inspection created' };
  }

  // ─── QC Dashboard ──────────────────────────────────
  @Get('dashboard')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'Get QC dashboard statistics' })
  async getDashboard(@Request() req: any) {
    const inspectorId = req.user.role === 'QUALITY_INSPECTOR' ? req.user.id : undefined;
    const data = await this.qualityService.getDashboardStats(inspectorId);
    return { success: true, data, message: 'Dashboard stats retrieved' };
  }

  // ─── My Inspections (QC Officer's personal history) ──
  @Get('my-inspections')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'Get logged-in inspector\'s inspection history' })
  async getMyInspections(@Request() req: any, @Query() query: PaginationDto & { result?: string }) {
    const data = await this.qualityService.getMyInspections(req.user.id, query);
    return { success: true, data, message: 'My inspections retrieved' };
  }

  // ─── Pending GRNs for QC ──────────────────────────
  @Get('pending-grns')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'Get receiving records awaiting quality inspection' })
  async getPendingGRNs() {
    const data = await this.qualityService.getPendingGRNs();
    return { success: true, data, message: 'Pending GRNs retrieved' };
  }

  // ─── All Inspections ──────────────────────────────
  @Get('inspections')
  @Roles(UserRole.QUALITY_INSPECTOR, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'List all quality inspections' })
  async findAllInspections(@Query() query: PaginationDto) {
    return this.qualityService.findAllInspections(query);
  }

  // ─── Inspection Actions ───────────────────────────
  @Put('inspections/:id/pass')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Pass an inspection (approve full quantity)' })
  async passInspection(@Param('id') id: string) {
    const data = await this.qualityService.passInspection(id);
    return { success: true, data, message: 'Inspection passed — coffee approved' };
  }

  @Put('inspections/:id/reject')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject an inspection (reject full quantity)' })
  async rejectInspection(@Param('id') id: string, @Body('notes') notes: string) {
    const data = await this.qualityService.rejectInspection(id, notes);
    return { success: true, data, message: 'Inspection rejected — coffee failed QC' };
  }

  @Put('inspections/:id/partial-accept')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Partially accept an inspection (split quantity)' })
  async partialAcceptInspection(
    @Param('id') id: string,
    @Body('acceptedQuantityKg') acceptedQuantityKg: number,
    @Body('notes') notes: string,
  ) {
    const data = await this.qualityService.partialAcceptInspection(id, acceptedQuantityKg, notes);
    return { success: true, data, message: 'Partial acceptance recorded' };
  }

  // ─── Cupping Sessions ─────────────────────────────
  @Post('cupping')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @ApiOperation({ summary: 'Create a cupping session' })
  async createCupping(@Body() dto: CreateCuppingDto, @Request() req: any) {
    const data = await this.qualityService.createCupping(dto, req.user.id);
    return { success: true, data, message: 'Cupping session created' };
  }

  @Get('cupping')
  @Roles(UserRole.QUALITY_INSPECTOR, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'List all cupping sessions' })
  async findAllCuppings(@Query() query: PaginationDto) {
    return this.qualityService.findAllCuppings(query);
  }

  @Put('cupping/:id/score')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit cupping scores' })
  async submitCuppingScore(@Param('id') id: string, @Body() dto: SubmitCuppingScoreDto) {
    const data = await this.qualityService.submitCuppingScore(id, dto);
    return { success: true, data, message: 'Cupping score submitted' };
  }

  @Put('cupping/:id/finalize')
  @Roles(UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finalize cupping session and calculate final score' })
  async finalizeCupping(@Param('id') id: string) {
    const data = await this.qualityService.finalizeCupping(id);
    return { success: true, data, message: 'Cupping session finalized' };
  }
}
