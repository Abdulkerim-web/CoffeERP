import {
  Controller,
  Get,
  Put,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { CompanyService } from './company.service';
import { UpdateCompanySettingsDto } from './dto/update-company-settings.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('company')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  // ─── COMPANY SETTINGS ────────────────────────────────────────────────────────

  @Get('settings')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT')
  async getSettings() {
    return this.companyService.getSettings();
  }

  @Put('settings')
  @Roles('GENERAL_MANAGER')
  async updateSettings(@Body() dto: UpdateCompanySettingsDto) {
    return this.companyService.updateSettings(dto);
  }

  @Put('settings/logo')
  @Roles('GENERAL_MANAGER')
  async updateLogo(@Body('logoUrl') logoUrl: string) {
    return this.companyService.updateLogo(logoUrl);
  }

  // ─── CURRENCIES ──────────────────────────────────────────────────────────────

  @Get('currencies')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP')
  async getCurrencies() {
    return this.companyService.getCurrencies();
  }

  @Get('currencies/base')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP')
  async getBaseCurrency() {
    return this.companyService.getBaseCurrency();
  }

  @Post('currencies')
  @Roles('GENERAL_MANAGER', 'ACCOUNTANT')
  async createCurrency(
    @Body()
    data: {
      code: string;
      name: string;
      symbol: string;
      exchangeRate?: number;
      isBase?: boolean;
    },
  ) {
    return this.companyService.upsertCurrency(data);
  }

  @Put('currencies/:code/rate')
  @Roles('GENERAL_MANAGER', 'ACCOUNTANT')
  async updateExchangeRate(
    @Param('code') code: string,
    @Body('rate') rate: number,
  ) {
    return this.companyService.updateExchangeRate(code, rate);
  }

  @Post('currencies/convert')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP')
  async convertCurrency(
    @Body()
    data: {
      amount: number;
      fromCurrency: string;
      toCurrency: string;
    },
  ) {
    return this.companyService.convertCurrency(
      data.amount,
      data.fromCurrency,
      data.toCurrency,
    );
  }

  // ─── INVOICE TEMPLATES ───────────────────────────────────────────────────────

  @Get('invoice-templates')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP')
  async getInvoiceTemplates() {
    return this.companyService.getInvoiceTemplates();
  }

  @Get('invoice-templates/default')
  @Roles('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP')
  async getDefaultInvoiceTemplate() {
    return this.companyService.getDefaultInvoiceTemplate();
  }

  @Post('invoice-templates')
  @Roles('GENERAL_MANAGER', 'ACCOUNTANT')
  async createInvoiceTemplate(@Body() data: any) {
    return this.companyService.upsertInvoiceTemplate(null, data);
  }

  @Put('invoice-templates/:id')
  @Roles('GENERAL_MANAGER', 'ACCOUNTANT')
  async updateInvoiceTemplate(@Param('id') id: string, @Body() data: any) {
    return this.companyService.upsertInvoiceTemplate(id, data);
  }

  @Delete('invoice-templates/:id')
  @Roles('GENERAL_MANAGER')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteInvoiceTemplate(@Param('id') id: string) {
    await this.companyService.deleteInvoiceTemplate(id);
  }
}
