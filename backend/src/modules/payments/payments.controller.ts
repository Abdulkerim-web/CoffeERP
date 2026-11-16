import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Payments')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'payments', version: '1' })
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT, UserRole.SALES_REP)
  @ApiOperation({ summary: 'List all invoices and their payment status' })
  async findAll(@Query() query: PaginationDto) { return this.paymentsService.findAll(query); }

  @Post(':receivableId/record')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Record a payment against an invoice' })
  async record(
    @Param('receivableId') receivableId: string,
    @Body() body: { amount: number; method: string; reference?: string; bankAccountId?: string },
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.paymentsService.recordPayment(receivableId, body.amount, body.method, body.reference, body.bankAccountId, userId);
    return { success: true, data, message: 'Payment recorded' };
  }

  @Get('aging')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get AR aging report (30/60/90 days)' })
  async aging() {
    const data = await this.paymentsService.getAgingReport();
    return { success: true, data, message: 'Aging report generated' };
  }
}
