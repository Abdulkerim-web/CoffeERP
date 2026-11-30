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
exports.RegistrationController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const client_1 = require("@prisma/client");
const registration_service_1 = require("./registration.service");
const registration_dto_1 = require("./dto/registration.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const skip_customer_block_decorator_1 = require("../../common/decorators/skip-customer-block.decorator");
let RegistrationController = class RegistrationController {
    constructor(registrationService) {
        this.registrationService = registrationService;
    }
    async submit(dto) {
        const data = await this.registrationService.submitApplication(dto);
        return {
            success: true,
            data,
            message: 'Registration application submitted and pending manager approval.',
        };
    }
    async getStatus(ref, token, email) {
        const data = await this.registrationService.getPublicStatus(ref, token, email);
        return {
            success: true,
            data,
            message: 'Registration status retrieved.',
        };
    }
    async list(status, search) {
        const data = await this.registrationService.listApplications(status, search);
        return { success: true, data, message: 'Registration applications retrieved.' };
    }
    async pendingCount() {
        const data = await this.registrationService.getPendingCount();
        return { success: true, data, message: 'Pending count retrieved.' };
    }
    async findOne(id) {
        const data = await this.registrationService.getApplicationById(id);
        return { success: true, data, message: 'Application retrieved.' };
    }
    async approve(id, managerUserId, dto) {
        const data = await this.registrationService.approveApplication(id, managerUserId, dto);
        return { success: true, data, message: 'Customer registration approved.' };
    }
    async deny(id, managerUserId, dto) {
        const data = await this.registrationService.denyApplication(id, managerUserId, dto);
        return { success: true, data, message: 'Customer registration denied.' };
    }
};
exports.RegistrationController = RegistrationController;
__decorate([
    (0, common_1.Post)(),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Submit a customer self-registration application (Public)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [registration_dto_1.CreateCustomerRegistrationDto]),
    __metadata("design:returntype", Promise)
], RegistrationController.prototype, "submit", null);
__decorate([
    openapi.ApiQuery({ name: "token", required: false }),
    openapi.ApiQuery({ name: "email", required: false }),
    (0, common_1.Get)('status'),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    (0, swagger_1.ApiOperation)({ summary: 'Check registration application status (Public with token or email)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('ref')),
    __param(1, (0, common_1.Query)('token')),
    __param(2, (0, common_1.Query)('email')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], RegistrationController.prototype, "getStatus", null);
__decorate([
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    (0, common_1.Get)(),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List all customer registration applications' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('status')),
    __param(1, (0, common_1.Query)('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], RegistrationController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('pending-count'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get count of pending customer registration applications' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], RegistrationController.prototype, "pendingCount", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get single registration application details' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], RegistrationController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(':id/approve'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Approve a customer registration application' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, registration_dto_1.ReviewRegistrationDto]),
    __metadata("design:returntype", Promise)
], RegistrationController.prototype, "approve", null);
__decorate([
    (0, common_1.Post)(':id/deny'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Deny a customer registration application' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, registration_dto_1.ReviewRegistrationDto]),
    __metadata("design:returntype", Promise)
], RegistrationController.prototype, "deny", null);
exports.RegistrationController = RegistrationController = __decorate([
    (0, swagger_1.ApiTags)('Customer Registrations'),
    (0, common_1.Controller)({ path: 'customer-registrations', version: '1' }),
    __metadata("design:paramtypes", [registration_service_1.RegistrationService])
], RegistrationController);
//# sourceMappingURL=registration.controller.js.map