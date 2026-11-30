import { Controller, Get, Post, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole, PaymentStatus, SupplierPaymentStatus } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Payments & Finance')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'payments', version: '1' })
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // ═══════════════════════════════════════════════════════════
  //  FINANCIAL DASHBOARD & OVERVIEW
  // ═══════════════════════════════════════════════════════════

  @Get('dashboard')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get unified executive financial dashboard, AR/AP, cash balances, and VAT breakdown' })
  async getDashboard() {
    const data = await this.paymentsService.getFinanceDashboard();
    return { success: true, data, message: 'Finance dashboard generated' };
  }

  // ═══════════════════════════════════════════════════════════
  //  ACCOUNTS RECEIVABLE (CUSTOMER INVOICES & PAYMENTS)
  // ═══════════════════════════════════════════════════════════

  @Get()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT, UserRole.SALES_REP)
  @ApiOperation({ summary: 'List customer receivables and invoices' })
  async findAll(@Query() query: PaginationDto & { customerId?: string; status?: PaymentStatus }) {
    return this.paymentsService.findAll(query);
  }

  @Get('aging')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get AR customer aging report (30/60/90 days)' })
  async aging() {
    const data = await this.paymentsService.getAgingReport();
    return { success: true, data, message: 'AR Aging report generated' };
  }

  @Post(':receivableId/record')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record customer payment against an invoice (updates bank balance & ledger)' })
  async record(
    @Param('receivableId') receivableId: string,
    @Body() body: { amount: number; method: string; reference?: string; bankAccountId?: string },
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.paymentsService.recordPayment(
      receivableId,
      Number(body.amount),
      body.method,
      body.reference,
      body.bankAccountId,
      userId,
    );
    return { success: true, data, message: 'Customer payment recorded and credited to treasury' };
  }

  // ═══════════════════════════════════════════════════════════
  //  ACCOUNTS PAYABLE (SUPPLIER OBLIGATIONS & PAYMENTS)
  // ═══════════════════════════════════════════════════════════

  @Get('payables/summary')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get supplier payables summary and stats' })
  async payablesSummary() {
    const data = await this.paymentsService.getPayablesSummary();
    return { success: true, data, message: 'Payables summary generated' };
  }

  @Get('payables/aging')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get supplier payables aging report (30/60/90 days)' })
  async payablesAging() {
    const data = await this.paymentsService.getSupplierAgingReport();
    return { success: true, data, message: 'AP Aging report generated' };
  }

  @Get('payables/all')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'List all supplier payables (accounts payable obligations)' })
  async findAllPayables(@Query() query: PaginationDto & { supplierId?: string; status?: PaymentStatus }) {
    return this.paymentsService.findAllPayables(query);
  }

  @Get('payables/:id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Get supplier payable detail with payment history' })
  async findPayableById(@Param('id') id: string) {
    const data = await this.paymentsService.findPayableById(id);
    return { success: true, data, message: 'Supplier payable retrieved' };
  }

  @Post('payables/:payableId/record')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record supplier payment (debits company bank account and notifies supplier)' })
  async recordSupplierPayment(
    @Param('payableId') payableId: string,
    @Body() body: { amount: number; method: string; reference?: string; bankAccountId?: string; notes?: string; paymentDate?: string },
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.paymentsService.recordSupplierPayment(
      payableId,
      Number(body.amount),
      body.method,
      body.reference,
      body.bankAccountId,
      userId,
      body.notes,
      body.paymentDate,
    );
    return { success: true, data, message: 'Supplier payment executed and debited from bank account' };
  }

  @Get('supplier-payments')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'List individual supplier payment transactions with confirmation & notification status' })
  async getSupplierPayments(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('supplierId') supplierId?: string,
    @Query('status') status?: SupplierPaymentStatus,
  ) {
    return this.paymentsService.getSupplierPayments({ page, limit, supplierId, status });
  }

  @Post('supplier-payments/:id/resend-notification')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend supplier payment notification without duplicating financial transactions' })
  async resendSupplierPaymentNotification(@Param('id') id: string) {
    const data = await this.paymentsService.dispatchSupplierPaymentNotification(id);
    return { success: true, data, message: 'Supplier payment notification dispatch attempted' };
  }

  @Get(':id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT, UserRole.SALES_REP)
  @ApiOperation({ summary: 'Get customer receivable invoice details' })
  async findOne(@Param('id') id: string) {
    const data = await this.paymentsService.findOne(id);
    return { success: true, data, message: 'Invoice retrieved' };
  }
}
