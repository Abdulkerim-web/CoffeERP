import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CommissionStatus, UserRole } from '@prisma/client';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SalesRepPortalService } from './sales-rep-portal.service';

export class UpdateSelfProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  additionalContact?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  address?: string;
}

export class ChangeRepUsernameDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(40)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message: 'Username may only contain letters, numbers, dots, underscores, and hyphens.',
  })
  newUsername: string;
}

export class ChangeRepPasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(100)
  newPassword: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(100)
  confirmPassword: string;
}

@ApiTags('Sales Representative Portal')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SALES_REP)
@Controller({ path: 'rep-portal', version: '1' })
export class SalesRepPortalController {
  constructor(private readonly portalService: SalesRepPortalService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get authenticated sales representative dashboard KPIs and trends' })
  async getDashboard(
    @CurrentUser('id') userId: string,
    @Query('period') period?: string,
  ) {
    const data = await this.portalService.getDashboard(userId, period);
    return { success: true, data, message: 'Sales rep dashboard retrieved.' };
  }

  @Get('customers')
  @ApiOperation({ summary: 'List customers attributed to the authenticated sales representative' })
  async getMyCustomers(
    @CurrentUser('id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('status') status?: 'ACTIVE' | 'INACTIVE',
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: 'asc' | 'desc',
  ) {
    return this.portalService.getMyCustomers(userId, { page, limit, search, status, sortBy, order });
  }

  @Get('customers/:customerId')
  @ApiOperation({ summary: 'Get attributed customer profile and order history' })
  async getMyCustomerDetail(
    @CurrentUser('id') userId: string,
    @Param('customerId') customerId: string,
  ) {
    const data = await this.portalService.getMyCustomerDetail(userId, customerId);
    return { success: true, data, message: 'Customer portfolio detail retrieved.' };
  }

  @Get('sales')
  @ApiOperation({ summary: 'Get sales orders and collected revenue for attributed customers' })
  async getMySales(
    @CurrentUser('id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('customerId') customerId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const data = await this.portalService.getMySales(userId, { page, limit, customerId, fromDate, toDate });
    return { success: true, data, message: 'Sales summary retrieved.' };
  }

  @Get('earnings')
  @ApiOperation({ summary: 'Get commission accruals, balances, and settlement history' })
  async getMyEarnings(
    @CurrentUser('id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: CommissionStatus,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const data = await this.portalService.getMyEarnings(userId, { page, limit, status, fromDate, toDate });
    return { success: true, data, message: 'Commission earnings retrieved.' };
  }

  @Get('profile')
  @ApiOperation({ summary: 'Get authenticated sales representative profile' })
  async getProfile(@CurrentUser('id') userId: string) {
    const data = await this.portalService.getProfile(userId);
    return { success: true, data, message: 'Profile retrieved.' };
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update safe personal contact fields on sales representative profile' })
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateSelfProfileDto,
  ) {
    const data = await this.portalService.updateProfile(userId, dto);
    return { success: true, data, message: 'Profile updated.' };
  }

  @Put('profile/username')
  @ApiOperation({ summary: 'Change authenticated sales representative login username' })
  async changeUsername(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangeRepUsernameDto,
  ) {
    const data = await this.portalService.changeUsername(userId, dto.newUsername);
    return { success: true, data, message: 'Username updated successfully.' };
  }

  @Put('profile/password')
  @ApiOperation({ summary: 'Change authenticated sales representative password' })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangeRepPasswordDto,
  ) {
    const data = await this.portalService.changePassword(
      userId,
      dto.currentPassword,
      dto.newPassword,
      dto.confirmPassword,
    );
    return { success: true, data, message: 'Password changed successfully.' };
  }

  @Get('profile/id-document')
  @ApiOperation({ summary: 'Securely view own identification document' })
  async getIdDocument(
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ) {
    const doc = await this.portalService.getIdDocumentFile(userId);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.fileName)}"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(doc.fullPath);
  }
}
