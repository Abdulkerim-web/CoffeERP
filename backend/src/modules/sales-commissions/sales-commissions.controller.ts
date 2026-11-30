import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CommissionStatus, UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SalesCommissionsService } from './sales-commissions.service';
import { PayCommissionDto, ReverseCommissionDto } from './dto/sales-commissions.dto';

@ApiTags('Sales Commissions')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'sales-commissions', version: '1' })
export class SalesCommissionsController {
  constructor(private readonly commissionsService: SalesCommissionsService) {}

  @Get('dashboard')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get sales commission financial overview KPIs' })
  async getDashboard() {
    const data = await this.commissionsService.getDashboardSummary();
    return { success: true, data, message: 'Sales commission dashboard retrieved.' };
  }

  @Get('ledger')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get filterable sales commission accrual ledger' })
  async getLedger(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('salesRepresentativeId') salesRepresentativeId?: string,
    @Query('customerId') customerId?: string,
    @Query('status') status?: CommissionStatus,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: 'asc' | 'desc',
  ) {
    return this.commissionsService.getLedger({
      page,
      limit,
      search,
      salesRepresentativeId,
      customerId,
      status,
      fromDate,
      toDate,
      sortBy,
      order,
    });
  }

  @Get('representatives/:repId/outstanding')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get unpaid/partially paid commissions for a sales representative' })
  async getRepOutstanding(@Param('repId') repId: string) {
    const data = await this.commissionsService.getRepresentativeOutstanding(repId);
    return { success: true, data, message: 'Outstanding commissions retrieved.' };
  }

  @Post('pay')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a commission settlement payment for a sales representative' })
  async pay(
    @Body() dto: PayCommissionDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.commissionsService.payCommission(dto, userId);
    return { success: true, data, message: 'Commission payment recorded successfully.' };
  }

  @Post('payments/:paymentTransactionId/reverse')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reverse an unpaid commission when a customer payment is voided' })
  async reverse(
    @Param('paymentTransactionId') paymentTransactionId: string,
    @Body() dto: ReverseCommissionDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.commissionsService.reverseCommissionForPayment(
      paymentTransactionId,
      dto.reason,
      userId,
    );
    return { success: true, data, message: 'Commission reversed.' };
  }

  @Get('payments')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'List commission settlement payments' })
  async getPayments(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('salesRepresentativeId') salesRepresentativeId?: string,
    @Query('search') search?: string,
  ) {
    return this.commissionsService.getPaymentHistory({
      page,
      limit,
      salesRepresentativeId,
      search,
    });
  }

  @Get('payments/:id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get commission settlement payment details' })
  async getPaymentById(@Param('id') id: string) {
    const data = await this.commissionsService.getPaymentById(id);
    return { success: true, data, message: 'Commission settlement retrieved.' };
  }
}
