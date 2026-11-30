import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RoastedHandoverService } from './roasted-handover.service';

@ApiTags('Roasted Coffee Handover & Custody')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'roasted-handover', version: '1' })
export class RoastedHandoverController {
  constructor(private readonly svc: RoastedHandoverService) {}

  @Get('roaster-queue')
  @Roles(UserRole.HEAD_ROASTER, UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get completed roasting batches ready to send and returned roasted handovers' })
  async roasterQueue() {
    const data = await this.svc.getRoasterQueue();
    return { success: true, data };
  }

  @Get('storekeeper-queue')
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.INVENTORY_MANAGER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
  )
  @ApiOperation({ summary: 'Get roasted coffee transfers pending Storekeeper receipt, returned, or accepted' })
  async storekeeperQueue() {
    const data = await this.svc.getStorekeeperQueue();
    return { success: true, data };
  }

  @Get(':id')
  @Roles(
    UserRole.STORE_KEEPER,
    UserRole.HEAD_ROASTER,
    UserRole.INVENTORY_MANAGER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
  )
  @ApiOperation({ summary: 'Get single roasted coffee handover details' })
  async findOne(@Param('id') id: string) {
    const data = await this.svc.findOne(id);
    return { success: true, data };
  }

  @Post()
  @Roles(UserRole.HEAD_ROASTER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Head Roaster sends weighed roasted coffee to Storekeeper' })
  async send(
    @CurrentUser('id') roasterId: string,
    @Body() body: { roastingBatchId: string; roasterReportedKg: number; roasterNotes?: string },
  ) {
    return this.svc.sendToStorekeeper(roasterId, body);
  }

  @Post(':id/accept')
  @Roles(UserRole.STORE_KEEPER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Storekeeper approves & accepts roasted coffee custody with independent weight' })
  async accept(
    @Param('id') id: string,
    @CurrentUser('id') storekeeperId: string,
    @Body() body: { storekeeperReceivedKg: number; storekeeperNotes?: string },
  ) {
    return this.svc.acceptReceipt(id, storekeeperId, body);
  }

  @Post(':id/return')
  @Roles(UserRole.STORE_KEEPER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Storekeeper returns roasted coffee transfer to Head Roaster for review' })
  async returnForReview(
    @Param('id') id: string,
    @CurrentUser('id') storekeeperId: string,
    @Body() body: { storekeeperReceivedKg: number; returnReason: string; storekeeperNotes?: string },
  ) {
    return this.svc.returnForReview(id, storekeeperId, body);
  }

  @Post(':id/resubmit')
  @Roles(UserRole.HEAD_ROASTER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Head Roaster corrects and resubmits returned roasted coffee handover' })
  async resubmit(
    @Param('id') id: string,
    @CurrentUser('id') roasterId: string,
    @Body() body: { roasterReportedKg: number; roasterNotes?: string },
  ) {
    return this.svc.resubmit(id, roasterId, body);
  }
}
