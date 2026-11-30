import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoastLevel, UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  DispatchGreenHandoverDto,
  DispatchReserveReplenishmentDto,
  ReportGreenShortageDto,
  ResolveGreenDiscrepancyDto,
  ResubmitHandoverDto,
  ReturnHandoverForCorrectionDto,
  VerifyGreenHandoverDto,
} from './dto/green-handover.dto';
import { GreenHandoverService } from './green-handover.service';

@ApiTags('Green Handovers')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'green-handovers', version: '1' })
export class GreenHandoverController {
  constructor(private readonly svc: GreenHandoverService) {}

  @Get('demand')
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only workspace: approved customer orders & reserve deficits requiring green coffee preparation with yield & 20kg finished reserve calculation' })
  async getDemandQueue() {
    return {
      success: true,
      data: await this.svc.getApprovedDemandQueue(),
      message: 'Approved production demand queue retrieved',
    };
  }

  @Get('reserve-overview')
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.HEAD_ROASTER,
    UserRole.INVENTORY_MANAGER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
  )
  @ApiOperation({ summary: 'Read-only overview of 20 kg finished roasted reserve targets, eligible stock, deficits, and replenishment status for preferred origins' })
  async getReserveOverview() {
    return {
      success: true,
      data: await this.svc.getReserveOverview(),
      message: 'Preferred origin reserve overview retrieved',
    };
  }

  @Get('reserve-preview')
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only: authoritative calculation preview for standalone reserve replenishment' })
  async getReservePreview(
    @Query('originId') originId: string,
    @Query('roastLevel') roastLevel?: RoastLevel,
  ) {
    return {
      success: true,
      data: await this.svc.previewStandaloneReserveReplenishment(originId, roastLevel || RoastLevel.MEDIUM),
      message: 'Standalone reserve replenishment preview calculated',
    };
  }

  @Get('roaster-queue')
  @Roles(
    UserRole.HEAD_ROASTER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.STORE_KEEPER,
    UserRole.INVENTORY_MANAGER,
  )
  @ApiOperation({ summary: 'Head Roaster workspace: green coffee handovers awaiting physical receipt & weighing' })
  async getRoasterQueue() {
    return {
      success: true,
      data: await this.svc.getRoasterVerificationQueue(),
      message: 'Roaster green handover verification queue retrieved',
    };
  }

  @Get('returned')
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only: green coffee handovers returned by Head Roaster for correction & resubmission' })
  async getReturnedQueue() {
    return {
      success: true,
      data: await this.svc.getReturnedForCorrectionQueue(),
      message: 'Returned-for-correction handovers retrieved',
    };
  }

  @Get()
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.HEAD_ROASTER,
    UserRole.INVENTORY_MANAGER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
  )
  @ApiOperation({ summary: 'List green coffee handovers' })
  async findAll(@Query('status') status?: string, @Query('orderId') orderId?: string) {
    return {
      success: true,
      data: await this.svc.findAll({ status, orderId }),
      message: 'Green coffee handovers retrieved',
    };
  }

  @Get(':id')
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.HEAD_ROASTER,
    UserRole.INVENTORY_MANAGER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
  )
  @ApiOperation({ summary: 'Get green coffee handover details' })
  async findOne(@Param('id') id: string) {
    return {
      success: true,
      data: await this.svc.findOne(id),
      message: 'Green coffee handover retrieved',
    };
  }

  @Post('dispatch')
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only: allocate green lots, record prepared weight, and send handover to Head Roaster' })
  async dispatch(@Body() dto: DispatchGreenHandoverDto, @CurrentUser('id') storekeeperId: string) {
    return {
      success: true,
      data: await this.svc.dispatchHandover(storekeeperId, dto),
      message: 'Green coffee weighed, reserved, and dispatched to Head Roaster',
    };
  }

  @Post('reserve-replenish')
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only: initiate and dispatch a standalone reserve replenishment handover for a preferred origin' })
  async dispatchReserveReplenishment(
    @Body() dto: DispatchReserveReplenishmentDto,
    @CurrentUser('id') storekeeperId: string,
  ) {
    return {
      success: true,
      data: await this.svc.dispatchStandaloneReserveReplenishment(storekeeperId, dto),
      message: 'Standalone reserve replenishment weighed, allocated, and dispatched to Head Roaster',
    };
  }

  @Post('report-shortage')
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only: notify Managers & Inventory Manager when green stock blocks preparation' })
  async reportShortage(@Body() dto: ReportGreenShortageDto, @CurrentUser('id') userId: string) {
    return {
      success: true,
      data: await this.svc.reportShortage(userId, dto),
      message: 'Green coffee shortage alert sent',
    };
  }

  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.HEAD_ROASTER, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Head Roaster: independently weigh received green coffee and either verify receipt or raise discrepancy' })
  async verify(
    @Param('id') id: string,
    @Body() dto: VerifyGreenHandoverDto,
    @CurrentUser('id') roasterId: string,
  ) {
    const result = await this.svc.verifyHandover(id, roasterId, dto);
    return {
      success: true,
      data: result,
      message: result.matched
        ? 'Green coffee receipt verified. Roasting job is now unlocked.'
        : 'Weight discrepancy recorded. Roasting remains blocked until Manager resolution.',
    };
  }

  @Post(':id/return-for-correction')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.HEAD_ROASTER)
  @ApiOperation({ summary: 'Head Roaster-only: return a dispatched handover to Storekeeper for correction with a required reason' })
  async returnForCorrection(
    @Param('id') id: string,
    @Body() dto: ReturnHandoverForCorrectionDto,
    @CurrentUser('id') roasterId: string,
  ) {
    return {
      success: true,
      data: await this.svc.returnForCorrection(id, roasterId, dto),
      message: 'Handover returned to Storekeeper for correction',
    };
  }

  @Put(':id/resubmit')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only: edit a returned handover, adjust quantities/lots, and resubmit to Head Roaster' })
  async resubmit(
    @Param('id') id: string,
    @Body() dto: ResubmitHandoverDto,
    @CurrentUser('id') storekeeperId: string,
  ) {
    return {
      success: true,
      data: await this.svc.resubmitCorrectedHandover(id, storekeeperId, dto),
      message: 'Corrected handover resubmitted to Head Roaster for verification',
    };
  }

  @Post(':id/resolve-discrepancy')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Manager: resolve green coffee handover weight discrepancy' })
  async resolveDiscrepancy(
    @Param('id') id: string,
    @Body() dto: ResolveGreenDiscrepancyDto,
    @CurrentUser('id') managerId: string,
  ) {
    return {
      success: true,
      data: await this.svc.resolveDiscrepancy(id, managerId, dto),
      message: 'Green handover discrepancy resolved',
    };
  }

  @Put(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper-only: cancel an unverified green coffee handover and release reserved green lots' })
  async cancel(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser('id') userId: string,
  ) {
    return {
      success: true,
      data: await this.svc.cancelHandover(id, userId, reason),
      message: 'Green handover cancelled and reserved green coffee restored',
    };
  }
}
