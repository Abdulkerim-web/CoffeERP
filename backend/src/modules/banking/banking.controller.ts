import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { BankingService } from './banking.service';

@ApiTags('Banking & Treasury')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.ACCOUNTANT)
@Controller({ path: 'banking', version: '1' })
export class BankingController {
  constructor(private readonly svc: BankingService) {}

  @Get('accounts')
  @ApiOperation({ summary: 'List all active company bank accounts' })
  async getAccounts() {
    return { success: true, data: await this.svc.getAccounts(), message: 'Retrieved' };
  }

  @Post('accounts')
  @ApiOperation({ summary: 'Create a new company bank account' })
  async createAccount(@Body() body: any) {
    return { success: true, data: await this.svc.createAccount(body), message: 'Created' };
  }

  @Get('summary')
  @ApiOperation({ summary: 'Treasury cash summary and recent transactions' })
  async getSummary() {
    return { success: true, data: await this.svc.getSummary(), message: 'Retrieved' };
  }

  @Get('transactions')
  @ApiOperation({ summary: 'List transactions for bank account with pagination' })
  async getTransactions(@Query('accountId') accountId: string, @Query() q: PaginationDto) {
    return this.svc.getTransactions(accountId, q);
  }

  @Post('transactions')
  @ApiOperation({ summary: 'Record manual deposit or withdrawal on bank account' })
  async addTransaction(@Body() body: any, @CurrentUser('id') uid: string) {
    return { success: true, data: await this.svc.addTransaction(body, uid), message: 'Recorded' };
  }
}