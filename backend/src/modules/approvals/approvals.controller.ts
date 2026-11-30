import { Controller, Get, Put, Param, Body, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ApprovalsService } from './approvals.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Approvals')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
@Controller({ path: 'approvals', version: '1' })
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get()
  async findAll(@Query() query: PaginationDto & { status?: string }) {
    return { success: true, data: await this.approvalsService.findAll(query), message: 'Approvals retrieved' };
  }

  @Get('count')
  async getCount() {
    return { success: true, data: { pending: await this.approvalsService.getPendingCount() }, message: 'Count retrieved' };
  }

  @Get('stats')
  async getStats() {
    return { success: true, data: await this.approvalsService.getStats(), message: 'Stats retrieved' };
  }

  @Put(':id/approve')
  async approve(@Param('id') id: string, @Body() body: any, @CurrentUser('id') userId: string) {
    return { success: true, data: await this.approvalsService.approve(id, userId, body?.comments), message: 'Approved' };
  }

  @Put(':id/reject')
  async reject(@Param('id') id: string, @Body() body: any, @CurrentUser('id') userId: string) {
    return { success: true, data: await this.approvalsService.reject(id, userId, body?.reason || body?.comments || 'Rejected'), message: 'Rejected' };
  }
}
