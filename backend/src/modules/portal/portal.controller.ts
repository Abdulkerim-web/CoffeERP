import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PortalService } from './portal.service';
import { PortalLoginDto } from './dto/portal-login.dto';
import { PortalChangePasswordDto } from './dto/portal-change-password.dto';
import { PortalCreateOrderDto } from './dto/portal-create-order.dto';
import { PortalSubmitFeedbackDto } from './dto/portal-submit-feedback.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { SkipCustomerBlock } from '../../common/decorators/skip-customer-block.decorator';

@ApiTags('Customer Portal')
@Controller('portal')
// All portal routes must be exempted from BlockCustomerGuard
@SkipCustomerBlock()
export class PortalController {
  constructor(private readonly portalService: PortalService) {}

  // ─── Public Auth Endpoints ─────────────────────────────────────────────────

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Customer portal login' })
  login(@Request() req: any, @Body() dto: PortalLoginDto) {
    return this.portalService.login(
      dto,
      req.ip,
      req.headers['user-agent'],
    );
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Customer portal logout' })
  @ApiBearerAuth()
  logout(@Request() req: any, @Body('refreshToken') refreshToken: string) {
    return this.portalService.logout(req.user.id, refreshToken);
  }

  @Post('auth/refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh customer access token' })
  refresh(@Body('refreshToken') refreshToken: string) {
    return this.portalService.refreshToken(refreshToken);
  }

  // ─── Authenticated Portal Routes ───────────────────────────────────────────

  @Get('profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get customer profile and account info' })
  getProfile(@Request() req: any) {
    return this.portalService.getProfile(req.user.id);
  }

  @Patch('profile/password')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change portal account password' })
  changePassword(@Request() req: any, @Body() dto: PortalChangePasswordDto) {
    return this.portalService.changePassword(req.user.id, dto);
  }

  // ─── Catalog ───────────────────────────────────────────────────────────────

  @Get('catalog')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get available coffee catalog with pricing' })
  getCatalog() {
    return this.portalService.getCatalog();
  }

  // ─── Orders ────────────────────────────────────────────────────────────────

  @Get('orders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all orders for authenticated customer' })
  getOrders(@Request() req: any) {
    return this.portalService.getOrders(req.user.id);
  }

  @Get('orders/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get single order details' })
  getOrder(@Request() req: any, @Param('id') id: string) {
    return this.portalService.getOrder(req.user.id, id);
  }

  @Post('orders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Place a new order' })
  createOrder(@Request() req: any, @Body() dto: PortalCreateOrderDto) {
    return this.portalService.createOrder(req.user.id, dto);
  }

  // ─── Feedback ──────────────────────────────────────────────────────────────

  @Post('orders/:id/feedback')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit feedback for a fulfilled order' })
  submitFeedback(
    @Request() req: any,
    @Param('id') orderId: string,
    @Body() dto: PortalSubmitFeedbackDto,
  ) {
    return this.portalService.submitFeedback(req.user.id, orderId, dto);
  }

  // ─── Invoices ──────────────────────────────────────────────────────────────

  @Get('invoices')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get invoices and payment status' })
  getInvoices(@Request() req: any) {
    return this.portalService.getInvoices(req.user.id);
  }
}
