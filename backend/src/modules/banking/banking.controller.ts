import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { BankingService } from './banking.service';

@ApiTags('Banking')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'banking', version: '1' })
export class BankingController {
  constructor(private readonly svc: BankingService) {}
  @Get('accounts')     async getAccounts() { return { success: true, data: await this.svc.getAccounts(), message: 'Retrieved' }; }
  @Post('accounts')    async createAccount(@Body() body: any) { return { success: true, data: await this.svc.createAccount(body), message: 'Created' }; }
  @Get('summary')      async getSummary() { return { success: true, data: await this.svc.getSummary(), message: 'Retrieved' }; }
  @Get('transactions') async getTransactions(@Query('accountId') accountId: string, @Query() q: PaginationDto) { return this.svc.getTransactions(accountId, q); }
  @Post('transactions') async addTransaction(@Body() body: any, @CurrentUser('id') uid: string) { return { success: true, data: await this.svc.addTransaction(body, uid), message: 'Recorded' }; }
}