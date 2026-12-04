import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SkipCustomerBlock } from '../../common/decorators/skip-customer-block.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ChapaActor, ChapaService } from './chapa.service';
import { ChapaTransactionsQueryDto, InitializeChapaDto } from './dto/chapa.dto';

@ApiTags('Chapa Online Payments')
@Controller({ path: 'payments/chapa', version: '1' })
@SkipCustomerBlock()
export class ChapaController {
  constructor(private readonly chapaService: ChapaService) {}

  @Get('status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    UserRole.CUSTOMER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.ACCOUNTANT,
  )
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Check Chapa payment gateway configuration & sandbox/live mode' })
  getStatus() {
    return {
      success: true,
      data: this.chapaService.getConfigStatus(),
      message: 'Chapa status retrieved',
    };
  }

  @Post('initialize')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER, UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Initialize a Chapa hosted checkout session for an order' })
  async initialize(
    @Body() dto: InitializeChapaDto,
    @CurrentUser() actor: ChapaActor,
  ) {
    const data = await this.chapaService.initializeCheckout(dto, actor);
    return {
      success: true,
      data,
      message: 'Chapa checkout initialized',
    };
  }

  @Post('verify/:txRef')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    UserRole.CUSTOMER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.ACCOUNTANT,
  )
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify Chapa payment status and settle Finance receivable/ledger' })
  async verify(
    @Param('txRef') txRef: string,
    @CurrentUser() actor: ChapaActor,
  ) {
    const data = await this.chapaService.verifyAndSettleTransaction(txRef, actor);
    return {
      success: true,
      data,
      message: data.settled ? 'Payment verified and posted to Finance' : 'Verification checked',
    };
  }

  @Get('transactions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    UserRole.CUSTOMER,
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.ACCOUNTANT,
  )
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'List Chapa payment transactions' })
  async listTransactions(
    @Query() query: ChapaTransactionsQueryDto,
    @CurrentUser() actor: ChapaActor,
  ) {
    const data = await this.chapaService.listTransactions(query, actor);
    return {
      success: true,
      data,
      message: 'Chapa transactions retrieved',
    };
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Chapa server-to-server webhook callback (HMAC verified + server verification)' })
  async webhook(@Req() req: RawBodyRequest<Request>) {
    const body = (req.body || {}) as Record<string, unknown>;
    return this.chapaService.handleWebhook(
      req.rawBody,
      body,
      req.headers as Record<string, string | string[] | undefined>,
    );
  }
}

