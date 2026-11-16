import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateCompanySettingsDto } from './dto/update-company-settings.dto';

@Injectable()
export class CompanyService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get company settings (returns first/only record, creates default if none exists)
   */
  async getSettings() {
    let settings = await this.prisma.companySetting.findFirst();
    
    if (!settings) {
      // Create default settings on first access
      settings = await this.prisma.companySetting.create({
        data: {
          companyName: 'Coffee Roasting ERP',
          country: 'Ethiopia',
          baseCurrency: 'ETB',
          fiscalYearStart: 7, // Ethiopian fiscal year starts in July
          timezone: 'Africa/Addis_Ababa',
          language: 'en',
          dateFormat: 'DD/MM/YYYY',
          timeFormat: '24h',
        },
      });
    }

    return settings;
  }

  /**
   * Update company settings
   */
  async updateSettings(dto: UpdateCompanySettingsDto) {
    const existing = await this.getSettings();

    const updated = await this.prisma.companySetting.update({
      where: { id: existing.id },
      data: dto,
    });

    return updated;
  }

  /**
   * Upload logo and update settings
   */
  async updateLogo(logoUrl: string) {
    const existing = await this.getSettings();

    return this.prisma.companySetting.update({
      where: { id: existing.id },
      data: { logoUrl },
    });
  }

  /**
   * Get all currencies
   */
  async getCurrencies() {
    return this.prisma.currency.findMany({
      where: { isActive: true },
      orderBy: [
        { isBase: 'desc' }, // Base currency first
        { code: 'asc' },
      ],
    });
  }

  /**
   * Get base currency
   */
  async getBaseCurrency() {
    const base = await this.prisma.currency.findFirst({
      where: { isBase: true },
    });

    if (!base) {
      throw new NotFoundException('Base currency not configured');
    }

    return base;
  }

  /**
   * Create or update currency
   */
  async upsertCurrency(data: {
    code: string;
    name: string;
    symbol: string;
    exchangeRate?: number;
    isBase?: boolean;
  }) {
    // If setting as base currency, unset others
    if (data.isBase) {
      await this.prisma.currency.updateMany({
        where: { isBase: true },
        data: { isBase: false },
      });
    }

    const currency = await this.prisma.currency.upsert({
      where: { code: data.code },
      update: {
        name: data.name,
        symbol: data.symbol,
        exchangeRate: data.exchangeRate ?? 1,
        isBase: data.isBase ?? false,
        lastUpdated: new Date(),
      },
      create: {
        code: data.code,
        name: data.name,
        symbol: data.symbol,
        exchangeRate: data.exchangeRate ?? 1,
        isBase: data.isBase ?? false,
      },
    });

    return currency;
  }

  /**
   * Update exchange rate for a currency
   */
  async updateExchangeRate(code: string, rate: number) {
    const currency = await this.prisma.currency.findUnique({
      where: { code },
    });

    if (!currency) {
      throw new NotFoundException(`Currency ${code} not found`);
    }

    if (currency.isBase) {
      throw new Error('Cannot update exchange rate for base currency');
    }

    return this.prisma.currency.update({
      where: { code },
      data: {
        exchangeRate: rate,
        lastUpdated: new Date(),
      },
    });
  }

  /**
   * Convert amount between currencies
   */
  async convertCurrency(amount: number, fromCode: string, toCode: string) {
    const fromCurrency = await this.prisma.currency.findUnique({
      where: { code: fromCode },
    });
    const toCurrency = await this.prisma.currency.findUnique({
      where: { code: toCode },
    });

    if (!fromCurrency || !toCurrency) {
      throw new NotFoundException('Currency not found');
    }

    // Convert to base currency first, then to target currency
    const baseAmount = amount / fromCurrency.exchangeRate;
    const convertedAmount = baseAmount * toCurrency.exchangeRate;

    return {
      amount,
      fromCurrency: fromCode,
      toCurrency: toCode,
      convertedAmount,
      rate: toCurrency.exchangeRate / fromCurrency.exchangeRate,
    };
  }

  /**
   * Get all invoice templates
   */
  async getInvoiceTemplates() {
    return this.prisma.invoiceTemplate.findMany({
      orderBy: [
        { isDefault: 'desc' },
        { name: 'asc' },
      ],
    });
  }

  /**
   * Get default invoice template
   */
  async getDefaultInvoiceTemplate() {
    let template = await this.prisma.invoiceTemplate.findFirst({
      where: { isDefault: true },
    });

    if (!template) {
      // Create default template if none exists
      template = await this.prisma.invoiceTemplate.create({
        data: {
          name: 'Default',
          isDefault: true,
          footerText: 'Thank you for your business!\n\nPayment Terms: Net 30 days\nBank: Commercial Bank of Ethiopia\nAccount: XXXX-XXXX-XXXX',
          accentColor: '#6366f1',
          showCompanyInfo: true,
          showTaxId: true,
        },
      });
    }

    return template;
  }

  /**
   * Create or update invoice template
   */
  async upsertInvoiceTemplate(id: string | null, data: any) {
    // If setting as default, unset others
    if (data.isDefault) {
      await this.prisma.invoiceTemplate.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    if (id) {
      return this.prisma.invoiceTemplate.update({
        where: { id },
        data,
      });
    } else {
      return this.prisma.invoiceTemplate.create({
        data,
      });
    }
  }

  /**
   * Delete invoice template
   */
  async deleteInvoiceTemplate(id: string) {
    const template = await this.prisma.invoiceTemplate.findUnique({
      where: { id },
    });

    if (!template) {
      throw new NotFoundException('Invoice template not found');
    }

    if (template.isDefault) {
      throw new Error('Cannot delete default template');
    }

    return this.prisma.invoiceTemplate.delete({
      where: { id },
    });
  }
}
