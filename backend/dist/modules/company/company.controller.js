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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompanyController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const company_service_1 = require("./company.service");
const update_company_settings_dto_1 = require("./dto/update-company-settings.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
let CompanyController = class CompanyController {
    constructor(companyService) {
        this.companyService = companyService;
    }
    async getSettings() {
        return this.companyService.getSettings();
    }
    async updateSettings(dto) {
        return this.companyService.updateSettings(dto);
    }
    async updateLogo(logoUrl) {
        return this.companyService.updateLogo(logoUrl);
    }
    async getCurrencies() {
        return this.companyService.getCurrencies();
    }
    async getBaseCurrency() {
        return this.companyService.getBaseCurrency();
    }
    async createCurrency(data) {
        return this.companyService.upsertCurrency(data);
    }
    async updateExchangeRate(code, rate) {
        return this.companyService.updateExchangeRate(code, rate);
    }
    async convertCurrency(data) {
        return this.companyService.convertCurrency(data.amount, data.fromCurrency, data.toCurrency);
    }
    async getInvoiceTemplates() {
        return this.companyService.getInvoiceTemplates();
    }
    async getDefaultInvoiceTemplate() {
        return this.companyService.getDefaultInvoiceTemplate();
    }
    async createInvoiceTemplate(data) {
        return this.companyService.upsertInvoiceTemplate(null, data);
    }
    async updateInvoiceTemplate(id, data) {
        return this.companyService.upsertInvoiceTemplate(id, data);
    }
    async deleteInvoiceTemplate(id) {
        await this.companyService.deleteInvoiceTemplate(id);
    }
};
exports.CompanyController = CompanyController;
__decorate([
    (0, common_1.Get)('settings'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "getSettings", null);
__decorate([
    (0, common_1.Put)('settings'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [update_company_settings_dto_1.UpdateCompanySettingsDto]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "updateSettings", null);
__decorate([
    (0, common_1.Put)('settings/logo'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Body)('logoUrl')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "updateLogo", null);
__decorate([
    (0, common_1.Get)('currencies'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "getCurrencies", null);
__decorate([
    (0, common_1.Get)('currencies/base'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "getBaseCurrency", null);
__decorate([
    (0, common_1.Post)('currencies'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "createCurrency", null);
__decorate([
    (0, common_1.Put)('currencies/:code/rate'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('code')),
    __param(1, (0, common_1.Body)('rate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "updateExchangeRate", null);
__decorate([
    (0, common_1.Post)('currencies/convert'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP'),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "convertCurrency", null);
__decorate([
    (0, common_1.Get)('invoice-templates'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "getInvoiceTemplates", null);
__decorate([
    (0, common_1.Get)('invoice-templates/default'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ACCOUNTANT', 'SALES_REP'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "getDefaultInvoiceTemplate", null);
__decorate([
    (0, common_1.Post)('invoice-templates'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "createInvoiceTemplate", null);
__decorate([
    (0, common_1.Put)('invoice-templates/:id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER', 'ACCOUNTANT'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "updateInvoiceTemplate", null);
__decorate([
    (0, common_1.Delete)('invoice-templates/:id'),
    (0, roles_decorator_1.Roles)('GENERAL_MANAGER'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    openapi.ApiResponse({ status: common_1.HttpStatus.NO_CONTENT }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CompanyController.prototype, "deleteInvoiceTemplate", null);
exports.CompanyController = CompanyController = __decorate([
    (0, common_1.Controller)('company'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [company_service_1.CompanyService])
], CompanyController);
//# sourceMappingURL=company.controller.js.map