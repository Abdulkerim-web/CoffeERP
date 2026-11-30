import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { PortalAdminService } from './portal-admin.service';
import {
  PortalAdminCreatePriceDto,
  PortalAdminUpdatePriceDto,
  PortalAdminCreateUserDto,
  PortalAdminToggleAccessDto,
} from './dto/portal-admin-create-price.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Portal Admin')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.SALES_REP, UserRole.ACCOUNTANT)
@Controller({ path: 'portal-admin', version: '1' })
export class PortalAdminController {
  constructor(private readonly service: PortalAdminService) {}

  // ─── Customer Portal Access ─────────────────────────────────────────────

  @Get('customers')
  @ApiOperation({ summary: 'List customers with portal access status' })
  async listCustomers(@Query('search') search?: string) {
    const data = await this.service.listCustomersWithPortalStatus(search);
    return { success: true, data, message: 'Customers retrieved' };
  }

  @Patch('customers/:id/portal-access')
  @ApiOperation({ summary: 'Enable or disable customer portal access' })
  async togglePortalAccess(@Param('id') id: string, @Body() dto: PortalAdminToggleAccessDto) {
    const data = await this.service.togglePortalAccess(id, dto);
    return { success: true, data, message: `Portal access ${dto.portalIsActive ? 'enabled' : 'disabled'}` };
  }

  @Get('customers/:id/portal-users')
  @ApiOperation({ summary: 'List portal user accounts for a customer' })
  async listPortalUsers(@Param('id') id: string) {
    const data = await this.service.listPortalUsers(id);
    return { success: true, data, message: 'Portal users retrieved' };
  }

  @Post('customers/:id/portal-users')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Create a portal login account for a customer' })
  async createPortalUser(@Param('id') id: string, @Body() dto: PortalAdminCreateUserDto) {
    const data = await this.service.createPortalUser(id, dto);
    return { success: true, data, message: 'Portal user created' };
  }

  @Post('portal-users/:id/reset-password')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset portal user password' })
  async resetPortalUserPassword(
    @Param('id') id: string,
    @Body('newPassword') newPassword: string,
  ) {
    await this.service.resetPortalUserPassword(id, newPassword);
    return { success: true, data: null, message: 'Password reset successfully' };
  }

  @Patch('portal-users/:id/deactivate')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Deactivate a portal user account' })
  async deactivatePortalUser(@Param('id') id: string) {
    await this.service.deactivatePortalUser(id);
    return { success: true, data: null, message: 'Portal user deactivated' };
  }

  // ─── Coffee Origin Visibility ────────────────────────────────────────────

  @Get('origins')
  @ApiOperation({ summary: 'List coffee origins with portal visibility status' })
  async listOrigins() {
    const data = await this.service.listOrigins();
    return { success: true, data, message: 'Origins retrieved' };
  }

  @Patch('origins/:id/visibility')
  @ApiOperation({ summary: 'Toggle portal visibility of a coffee origin' })
  async toggleOriginVisibility(
    @Param('id') id: string,
    @Body('isPortalVisible') isPortalVisible: boolean,
  ) {
    const data = await this.service.toggleOriginVisibility(id, isPortalVisible);
    return { success: true, data, message: 'Origin visibility updated' };
  }

  @Patch('origins/:id/display-name')
  @ApiOperation({ summary: 'Set the portal display name for a coffee origin' })
  async updateOriginDisplayName(
    @Param('id') id: string,
    @Body('portalDisplayName') portalDisplayName: string,
  ) {
    const data = await this.service.updateOriginDisplayName(id, portalDisplayName);
    return { success: true, data, message: 'Display name updated' };
  }

  // ─── Portal Price Lists ──────────────────────────────────────────────────

  @Get('prices')
  @ApiOperation({ summary: 'List portal price list entries' })
  async listPrices(@Query('originId') originId?: string) {
    const data = await this.service.listPrices(originId);
    return { success: true, data, message: 'Prices retrieved' };
  }

  @Get('coverage')
  @ApiOperation({ summary: 'Get pricing coverage matrix and missing configurations per origin' })
  async getCoverage() {
    const data = await this.service.getPricingCoverage();
    return { success: true, data, message: 'Pricing coverage retrieved' };
  }

  @Post('prices')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Add or replace a portal price entry' })
  async createPrice(@Body() dto: PortalAdminCreatePriceDto) {
    const data = await this.service.createPrice(dto);
    return { success: true, data, message: 'Price entry created' };
  }

  @Patch('prices/:id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Update a portal price entry' })
  async updatePrice(@Param('id') id: string, @Body() dto: PortalAdminUpdatePriceDto) {
    const data = await this.service.updatePrice(id, dto);
    return { success: true, data, message: 'Price updated' };
  }

  @Delete('prices/:id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate a portal price entry' })
  async deactivatePrice(@Param('id') id: string) {
    const data = await this.service.deactivatePrice(id);
    return { success: true, data, message: 'Price deactivated' };
  }
}
