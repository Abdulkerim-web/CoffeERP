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
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { RegistrationService } from './registration.service';
import {
  CreateCustomerRegistrationDto,
  ReviewRegistrationDto,
} from './dto/registration.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SkipCustomerBlock } from '../../common/decorators/skip-customer-block.decorator';

@ApiTags('Customer Registrations')
@Controller({ path: 'customer-registrations', version: '1' })
export class RegistrationController {
  constructor(private readonly registrationService: RegistrationService) {}

  // ─── Public Endpoints ─────────────────────────────────────────────────────

  @Post()
  @SkipCustomerBlock()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Submit a customer self-registration application (Public)' })
  async submit(@Body() dto: CreateCustomerRegistrationDto) {
    const data = await this.registrationService.submitApplication(dto);
    return {
      success: true,
      data,
      message: 'Registration application submitted and pending manager approval.',
    };
  }

  @Get('status')
  @SkipCustomerBlock()
  @ApiOperation({ summary: 'Check registration application status (Public with token or email)' })
  async getStatus(
    @Query('ref') ref: string,
    @Query('token') token?: string,
    @Query('email') email?: string,
  ) {
    const data = await this.registrationService.getPublicStatus(ref, token, email);
    return {
      success: true,
      data,
      message: 'Registration status retrieved.',
    };
  }

  // ─── Manager Approval Endpoints ───────────────────────────────────────────

  @Get()
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'List all customer registration applications' })
  async list(
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const data = await this.registrationService.listApplications(status, search);
    return { success: true, data, message: 'Registration applications retrieved.' };
  }

  @Get('pending-count')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get count of pending customer registration applications' })
  async pendingCount() {
    const data = await this.registrationService.getPendingCount();
    return { success: true, data, message: 'Pending count retrieved.' };
  }

  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get single registration application details' })
  async findOne(@Param('id') id: string) {
    const data = await this.registrationService.getApplicationById(id);
    return { success: true, data, message: 'Application retrieved.' };
  }

  @Post(':id/approve')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a customer registration application' })
  async approve(
    @Param('id') id: string,
    @CurrentUser('id') managerUserId: string,
    @Body() dto: ReviewRegistrationDto,
  ) {
    const data = await this.registrationService.approveApplication(id, managerUserId, dto);
    return { success: true, data, message: 'Customer registration approved.' };
  }

  @Post(':id/deny')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deny a customer registration application' })
  async deny(
    @Param('id') id: string,
    @CurrentUser('id') managerUserId: string,
    @Body() dto: ReviewRegistrationDto,
  ) {
    const data = await this.registrationService.denyApplication(id, managerUserId, dto);
    return { success: true, data, message: 'Customer registration denied.' };
  }
}
