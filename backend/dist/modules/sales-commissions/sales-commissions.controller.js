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
exports.SalesCommissionsController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const sales_commissions_service_1 = require("./sales-commissions.service");
const sales_commissions_dto_1 = require("./dto/sales-commissions.dto");
let SalesCommissionsController = class SalesCommissionsController {
    constructor(commissionsService) {
        this.commissionsService = commissionsService;
    }
    async getDashboard() {
        const data = await this.commissionsService.getDashboardSummary();
        return { success: true, data, message: 'Sales commission dashboard retrieved.' };
    }
    async getLedger(page, limit, search, salesRepresentativeId, customerId, status, fromDate, toDate, sortBy, order) {
        return this.commissionsService.getLedger({
            page,
            limit,
            search,
            salesRepresentativeId,
            customerId,
            status,
            fromDate,
            toDate,
            sortBy,
            order,
        });
    }
    async getRepOutstanding(repId) {
        const data = await this.commissionsService.getRepresentativeOutstanding(repId);
        return { success: true, data, message: 'Outstanding commissions retrieved.' };
    }
    async pay(dto, userId) {
        const data = await this.commissionsService.payCommission(dto, userId);
        return { success: true, data, message: 'Commission payment recorded successfully.' };
    }
    async reverse(paymentTransactionId, dto, userId) {
        const data = await this.commissionsService.reverseCommissionForPayment(paymentTransactionId, dto.reason, userId);
        return { success: true, data, message: 'Commission reversed.' };
    }
    async getPayments(page, limit, salesRepresentativeId, search) {
        return this.commissionsService.getPaymentHistory({
            page,
            limit,
            salesRepresentativeId,
            search,
        });
    }
    async getPaymentById(id) {
        const data = await this.commissionsService.getPaymentById(id);
        return { success: true, data, message: 'Commission settlement retrieved.' };
    }
};
exports.SalesCommissionsController = SalesCommissionsController;
__decorate([
    (0, common_1.Get)('dashboard'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'Get sales commission financial overview KPIs' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SalesCommissionsController.prototype, "getDashboard", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    openapi.ApiQuery({ name: "salesRepresentativeId", required: false }),
    openapi.ApiQuery({ name: "customerId", required: false }),
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "fromDate", required: false }),
    openapi.ApiQuery({ name: "toDate", required: false }),
    openapi.ApiQuery({ name: "sortBy", required: false }),
    openapi.ApiQuery({ name: "order", required: false }),
    (0, common_1.Get)('ledger'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'Get filterable sales commission accrual ledger' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('search')),
    __param(3, (0, common_1.Query)('salesRepresentativeId')),
    __param(4, (0, common_1.Query)('customerId')),
    __param(5, (0, common_1.Query)('status')),
    __param(6, (0, common_1.Query)('fromDate')),
    __param(7, (0, common_1.Query)('toDate')),
    __param(8, (0, common_1.Query)('sortBy')),
    __param(9, (0, common_1.Query)('order')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, String, String, String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], SalesCommissionsController.prototype, "getLedger", null);
__decorate([
    (0, common_1.Get)('representatives/:repId/outstanding'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'Get unpaid/partially paid commissions for a sales representative' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('repId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SalesCommissionsController.prototype, "getRepOutstanding", null);
__decorate([
    (0, common_1.Post)('pay'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Record a commission settlement payment for a sales representative' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [sales_commissions_dto_1.PayCommissionDto, String]),
    __metadata("design:returntype", Promise)
], SalesCommissionsController.prototype, "pay", null);
__decorate([
    (0, common_1.Post)('payments/:paymentTransactionId/reverse'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Reverse an unpaid commission when a customer payment is voided' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('paymentTransactionId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, sales_commissions_dto_1.ReverseCommissionDto, String]),
    __metadata("design:returntype", Promise)
], SalesCommissionsController.prototype, "reverse", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "salesRepresentativeId", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    (0, common_1.Get)('payments'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'List commission settlement payments' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('salesRepresentativeId')),
    __param(3, (0, common_1.Query)('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, String, String]),
    __metadata("design:returntype", Promise)
], SalesCommissionsController.prototype, "getPayments", null);
__decorate([
    (0, common_1.Get)('payments/:id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'Get commission settlement payment details' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SalesCommissionsController.prototype, "getPaymentById", null);
exports.SalesCommissionsController = SalesCommissionsController = __decorate([
    (0, swagger_1.ApiTags)('Sales Commissions'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'sales-commissions', version: '1' }),
    __metadata("design:paramtypes", [sales_commissions_service_1.SalesCommissionsService])
], SalesCommissionsController);
//# sourceMappingURL=sales-commissions.controller.js.map