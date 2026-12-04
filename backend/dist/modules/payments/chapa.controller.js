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
exports.ChapaController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const client_1 = require("@prisma/client");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const skip_customer_block_decorator_1 = require("../../common/decorators/skip-customer-block.decorator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const chapa_service_1 = require("./chapa.service");
const chapa_dto_1 = require("./dto/chapa.dto");
let ChapaController = class ChapaController {
    constructor(chapaService) {
        this.chapaService = chapaService;
    }
    getStatus() {
        return {
            success: true,
            data: this.chapaService.getConfigStatus(),
            message: 'Chapa status retrieved',
        };
    }
    async initialize(dto, actor) {
        const data = await this.chapaService.initializeCheckout(dto, actor);
        return {
            success: true,
            data,
            message: 'Chapa checkout initialized',
        };
    }
    async verify(txRef, actor) {
        const data = await this.chapaService.verifyAndSettleTransaction(txRef, actor);
        return {
            success: true,
            data,
            message: data.settled ? 'Payment verified and posted to Finance' : 'Verification checked',
        };
    }
    async listTransactions(query, actor) {
        const data = await this.chapaService.listTransactions(query, actor);
        return {
            success: true,
            data,
            message: 'Chapa transactions retrieved',
        };
    }
    async webhook(req) {
        const body = (req.body || {});
        return this.chapaService.handleWebhook(req.rawBody, body, req.headers);
    }
};
exports.ChapaController = ChapaController;
__decorate([
    (0, common_1.Get)('status'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.CUSTOMER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, swagger_1.ApiOperation)({ summary: 'Check Chapa payment gateway configuration & sandbox/live mode' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ChapaController.prototype, "getStatus", null);
__decorate([
    (0, common_1.Post)('initialize'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.CUSTOMER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, throttler_1.Throttle)({ default: { limit: 15, ttl: 60000 } }),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Initialize a Chapa hosted checkout session for an order' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [chapa_dto_1.InitializeChapaDto, Object]),
    __metadata("design:returntype", Promise)
], ChapaController.prototype, "initialize", null);
__decorate([
    (0, common_1.Post)('verify/:txRef'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.CUSTOMER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Verify Chapa payment status and settle Finance receivable/ledger' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('txRef')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ChapaController.prototype, "verify", null);
__decorate([
    (0, common_1.Get)('transactions'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.CUSTOMER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, swagger_1.ApiOperation)({ summary: 'List Chapa payment transactions' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [chapa_dto_1.ChapaTransactionsQueryDto, Object]),
    __metadata("design:returntype", Promise)
], ChapaController.prototype, "listTransactions", null);
__decorate([
    (0, common_1.Post)('webhook'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Chapa server-to-server webhook callback (HMAC verified + server verification)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ChapaController.prototype, "webhook", null);
exports.ChapaController = ChapaController = __decorate([
    (0, swagger_1.ApiTags)('Chapa Online Payments'),
    (0, common_1.Controller)({ path: 'payments/chapa', version: '1' }),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    __metadata("design:paramtypes", [chapa_service_1.ChapaService])
], ChapaController);
//# sourceMappingURL=chapa.controller.js.map