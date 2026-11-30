"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompanyService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let CompanyService = class CompanyService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getSettings() {
        let settings = await this.prisma.companySetting.findFirst();
        if (!settings) {
            settings = await this.prisma.companySetting.create({
                data: {
                    companyName: 'Coffee Roasting ERP',
                    country: 'Ethiopia',
                    baseCurrency: 'ETB',
                    fiscalYearStart: 7,
                    timezone: 'Africa/Addis_Ababa',
                    language: 'en',
                    dateFormat: 'DD/MM/YYYY',
                    timeFormat: '24h',
                },
            });
        }
        return settings;
    }
    async updateSettings(dto) {
        const existing = await this.getSettings();
        const updated = await this.prisma.companySetting.update({
            where: { id: existing.id },
            data: dto,
        });
        return updated;
    }
    async updateLogo(logoUrl) {
        const existing = await this.getSettings();
        return this.prisma.companySetting.update({
            where: { id: existing.id },
            data: { logoUrl },
        });
    }
    async getCurrencies() {
        return this.prisma.currency.findMany({
            where: { isActive: true },
            orderBy: [
                { isBase: 'desc' },
                { code: 'asc' },
            ],
        });
    }
    async getBaseCurrency() {
        const base = await this.prisma.currency.findFirst({
            where: { isBase: true },
        });
        if (!base) {
            throw new common_1.NotFoundException('Base currency not configured');
        }
        return base;
    }
    async upsertCurrency(data) {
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
    async updateExchangeRate(code, rate) {
        const currency = await this.prisma.currency.findUnique({
            where: { code },
        });
        if (!currency) {
            throw new common_1.NotFoundException(`Currency ${code} not found`);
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
    async convertCurrency(amount, fromCode, toCode) {
        const fromCurrency = await this.prisma.currency.findUnique({
            where: { code: fromCode },
        });
        const toCurrency = await this.prisma.currency.findUnique({
            where: { code: toCode },
        });
        if (!fromCurrency || !toCurrency) {
            throw new common_1.NotFoundException('Currency not found');
        }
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
    async getInvoiceTemplates() {
        return this.prisma.invoiceTemplate.findMany({
            orderBy: [
                { isDefault: 'desc' },
                { name: 'asc' },
            ],
        });
    }
    async getDefaultInvoiceTemplate() {
        let template = await this.prisma.invoiceTemplate.findFirst({
            where: { isDefault: true },
        });
        if (!template) {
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
    async upsertInvoiceTemplate(id, data) {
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
        }
        else {
            return this.prisma.invoiceTemplate.create({
                data,
            });
        }
    }
    async deleteInvoiceTemplate(id) {
        const template = await this.prisma.invoiceTemplate.findUnique({
            where: { id },
        });
        if (!template) {
            throw new common_1.NotFoundException('Invoice template not found');
        }
        if (template.isDefault) {
            throw new Error('Cannot delete default template');
        }
        return this.prisma.invoiceTemplate.delete({
            where: { id },
        });
    }
};
exports.CompanyService = CompanyService;
exports.CompanyService = CompanyService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CompanyService);
//# sourceMappingURL=company.service.js.map