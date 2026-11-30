import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { PayrollService } from './payroll.service';

@ApiTags('Payroll')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.GENERAL_MANAGER, UserRole.HR_MANAGER, UserRole.ACCOUNTANT)
@Controller({ path: 'payroll', version: '1' })
export class PayrollController {
  constructor(private readonly svc: PayrollService) {}
  @Get() async findAll(@Query() q: PaginationDto) { return this.svc.findAllRuns(q); }
  @Post('generate') async generate(@Body() body: { month: number; year: number }, @CurrentUser('id') uid: string) { return { success: true, data: await this.svc.generatePayroll(body.month, body.year, uid), message: 'Generated' }; }
  @Put(':id/approve') async approve(@Param('id') id: string, @CurrentUser('id') uid: string) { return { success: true, data: await this.svc.approveRun(id, uid), message: 'Approved' }; }
  @Get(':id/employees') async getEmployees(@Param('id') id: string) { return { success: true, data: await this.svc.getRunEmployees(id), message: 'Retrieved' }; }
}