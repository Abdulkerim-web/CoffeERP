import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { SupplierPortalService } from './supplier-portal.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Supplier Portal')
@ApiBearerAuth()
@Controller('api/v1/supplier-portal')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPPLIER')
export class SupplierPortalController {
  constructor(private readonly supplierPortalService: SupplierPortalService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get supplier dashboard data' })
  async getDashboard(@Request() req: any) {
    return this.supplierPortalService.getSupplierDashboard(req.user.userId);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Get supplier profile' })
  async getProfile(@Request() req: any) {
    return this.supplierPortalService.getSupplierProfile(req.user.userId);
  }

  @Get('purchase-orders')
  @ApiOperation({ summary: 'Get all purchase orders for supplier' })
  async getPurchaseOrders(@Request() req: any) {
    return this.supplierPortalService.getPurchaseOrders(req.user.userId);
  }

  @Get('purchase-orders/:id')
  @ApiOperation({ summary: 'Get purchase order details' })
  async getPurchaseOrderDetails(@Request() req: any, @Param('id') id: string) {
    return this.supplierPortalService.getPurchaseOrderDetails(req.user.userId, id);
  }

  @Get('deliveries')
  @ApiOperation({ summary: 'Get all deliveries for supplier' })
  async getDeliveries(@Request() req: any) {
    return this.supplierPortalService.getDeliveries(req.user.userId);
  }

  @Get('quality-results')
  @ApiOperation({ summary: 'Get quality inspection results' })
  async getQualityResults(@Request() req: any) {
    return this.supplierPortalService.getQualityResults(req.user.userId);
  }

  @Get('payment-information')
  @ApiOperation({ summary: 'Get payment information' })
  async getPaymentInformation(@Request() req: any) {
    return this.supplierPortalService.getPaymentInformation(req.user.userId);
  }
}
