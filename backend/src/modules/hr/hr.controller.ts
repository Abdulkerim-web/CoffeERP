import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { HrService } from './hr.service';

@ApiTags('HR')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'hr', version: '1' })
export class HrController {
  constructor(private readonly svc: HrService) {}
  @Get('summary') async getSummary() { return { success: true, data: await this.svc.getHrSummary(), message: 'HR summary' }; }
  @Get('leaves') async findLeaves(@Query() q: PaginationDto) { return this.svc.findAllLeaves(q); }
  @Post('leaves') async applyLeave(@Body() body: any, @CurrentUser('id') uid: string) { return { success: true, data: await this.svc.applyLeave(body, uid), message: 'Applied' }; }
  @Put('leaves/:id/approve') async approveLeave(@Param('id') id: string, @Body() body: any) { return { success: true, data: await this.svc.approveLeave(id, body.approved, body.reason), message: 'Updated' }; }
  @Get('attendance') async getAttendance(@Query() q: any) { return this.svc.getAttendance(q); }
}