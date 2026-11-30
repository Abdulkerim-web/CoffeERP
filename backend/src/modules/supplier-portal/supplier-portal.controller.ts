import { Controller, Get, Post, Body, Param, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { SupplierPortalService } from './supplier-portal.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { SkipCustomerBlock } from '../../common/decorators/skip-customer-block.decorator';

@ApiTags('Supplier Portal')
@ApiBearerAuth()
@Controller({ path: 'supplier-portal', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPPLIER')
@SkipCustomerBlock() // SUPPLIER role; guard already restricts to SUPPLIER only
export class SupplierPortalController {
  constructor(private readonly supplierPortalService: SupplierPortalService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get supplier dashboard data' })
  async getDashboard(@Request() req: any) {
    // Fixed: was req.user.userId (undefined); JWT strategy injects req.user.id
    return this.supplierPortalService.getSupplierDashboard(req.user.id);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Get supplier profile' })
  async getProfile(@Request() req: any) {
    // Fixed: was req.user.userId (undefined); JWT strategy injects req.user.id
    return this.supplierPortalService.getSupplierProfile(req.user.id);
  }

  @Get('purchase-orders')
  @ApiOperation({ summary: 'Get all purchase orders for supplier' })
  async getPurchaseOrders(@Request() req: any) {
    // Fixed: was req.user.userId (undefined); JWT strategy injects req.user.id
    return this.supplierPortalService.getPurchaseOrders(req.user.id);
  }

  @Get('purchase-orders/:id')
  @ApiOperation({ summary: 'Get purchase order details' })
  async getPurchaseOrderDetails(@Request() req: any, @Param('id') id: string) {
    // Fixed: was req.user.userId (undefined); JWT strategy injects req.user.id
    return this.supplierPortalService.getPurchaseOrderDetails(req.user.id, id);
  }

  @Get('deliveries')
  @ApiOperation({ summary: 'Get all deliveries for supplier' })
  async getDeliveries(@Request() req: any) {
    // Fixed: was req.user.userId (undefined); JWT strategy injects req.user.id
    return this.supplierPortalService.getDeliveries(req.user.id);
  }

  @Get('quality-results')
  @ApiOperation({ summary: 'Get quality inspection results' })
  async getQualityResults(@Request() req: any) {
    // Fixed: was req.user.userId (undefined); JWT strategy injects req.user.id
    return this.supplierPortalService.getQualityResults(req.user.id);
  }

  @Get('payment-information')
  @ApiOperation({ summary: 'Get payment information' })
  async getPaymentInformation(@Request() req: any) {
    return this.supplierPortalService.getPaymentInformation(req.user.id);
  }

  @Get('payments')
  @ApiOperation({ summary: 'Get supplier payables and individual payment records for confirmation' })
  async getPayments(@Request() req: any) {
    const data = await this.supplierPortalService.getSupplierPayments(req.user.id);
    return { success: true, data, message: 'Supplier payments retrieved.' };
  }

  @Post('payments/:paymentId/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supplier confirms receipt of a recorded payment' })
  async confirmPayment(
    @Request() req: any,
    @Param('paymentId') paymentId: string,
    @Body() body: { notes?: string },
  ) {
    const data = await this.supplierPortalService.confirmPaymentReceipt(req.user.id, paymentId, body?.notes);
    return { success: true, data, message: 'Payment receipt confirmed.' };
  }

  @Post('payments/:paymentId/dispute')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supplier reports a discrepancy on a recorded payment' })
  async disputePayment(
    @Request() req: any,
    @Param('paymentId') paymentId: string,
    @Body() body: { reason: string },
  ) {
    const data = await this.supplierPortalService.disputePayment(req.user.id, paymentId, body?.reason);
    return { success: true, data, message: 'Payment discrepancy reported.' };
  }
}
