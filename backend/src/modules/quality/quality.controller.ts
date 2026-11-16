import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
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
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Quality')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'quality', version: '1' })
export class QualityController {
  constructor(private readonly qualityService: QualityService) {}

  @Post('inspections')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.QUALITY_INSPECTOR, UserRole.INVENTORY_MANAGER)
  @ApiOperation({ summary: 'Create a quality inspection for a received lot' })
  async createInspection(@Body() dto: CreateInspectionDto, @CurrentUser('id') userId: string) {
    const data = await this.qualityService.createInspection(dto, userId);
    return { success: true, data, message: 'Inspection created' };
  }

  @Get('inspections')
  @ApiOperation({ summary: 'List all quality inspections' })
  async findAllInspections(@Query() query: PaginationDto) {
    return this.qualityService.findAllInspections(query);
  }

  @Put('inspections/:id/pass')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Pass a lot through quality inspection' })
  async passInspection(@Param('id') id: string) {
    const data = await this.qualityService.passInspection(id);
    return { success: true, data, message: 'Lot passed quality inspection' };
  }

  @Put('inspections/:id/reject')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a lot from quality inspection' })
  async rejectInspection(@Param('id') id: string, @Body('notes') notes: string) {
    const data = await this.qualityService.rejectInspection(id, notes);
    return { success: true, data, message: 'Lot rejected from quality inspection' };
  }

  @Post('cupping')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.QUALITY_INSPECTOR, UserRole.HEAD_ROASTER)
  @ApiOperation({ summary: 'Create a new cupping session' })
  async createCupping(@Body() dto: CreateCuppingDto, @CurrentUser('id') userId: string) {
    const data = await this.qualityService.createCupping(dto, userId);
    return { success: true, data, message: 'Cupping session created' };
  }

  @Get('cupping')
  @ApiOperation({ summary: 'List all cupping sessions' })
  async findAllCuppings(@Query() query: PaginationDto) {
    return this.qualityService.findAllCuppings(query);
  }

  @Put('cupping/:id/score')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.QUALITY_INSPECTOR, UserRole.HEAD_ROASTER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit cupping scores for a session' })
  async submitScore(@Param('id') id: string, @Body() dto: SubmitCuppingScoreDto) {
    const data = await this.qualityService.submitCuppingScore(id, dto);
    return { success: true, data, message: 'Scores submitted' };
  }

  @Put('cupping/:id/finalize')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.QUALITY_INSPECTOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finalize cupping session and auto-assign grade' })
  async finalize(@Param('id') id: string) {
    const data = await this.qualityService.finalizeCupping(id);
    return { success: true, data, message: `Cupping finalized. Final score: ${data.finalScore}. Grade: ${data.grade}` };
  }
}
