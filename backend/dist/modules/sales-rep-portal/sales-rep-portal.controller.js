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
exports.SalesRepPortalController = exports.ChangeRepPasswordDto = exports.ChangeRepUsernameDto = exports.UpdateSelfProfileDto = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const sales_rep_portal_service_1 = require("./sales-rep-portal.service");
class UpdateSelfProfileDto {
}
exports.UpdateSelfProfileDto = UpdateSelfProfileDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], UpdateSelfProfileDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], UpdateSelfProfileDto.prototype, "additionalContact", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(250),
    __metadata("design:type", String)
], UpdateSelfProfileDto.prototype, "address", void 0);
class ChangeRepUsernameDto {
}
exports.ChangeRepUsernameDto = ChangeRepUsernameDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MinLength)(3),
    (0, class_validator_1.MaxLength)(40),
    (0, class_validator_1.Matches)(/^[a-zA-Z0-9._-]+$/, {
        message: 'Username may only contain letters, numbers, dots, underscores, and hyphens.',
    }),
    __metadata("design:type", String)
], ChangeRepUsernameDto.prototype, "newUsername", void 0);
class ChangeRepPasswordDto {
}
exports.ChangeRepPasswordDto = ChangeRepPasswordDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], ChangeRepPasswordDto.prototype, "currentPassword", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MinLength)(8),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], ChangeRepPasswordDto.prototype, "newPassword", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MinLength)(8),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], ChangeRepPasswordDto.prototype, "confirmPassword", void 0);
let SalesRepPortalController = class SalesRepPortalController {
    constructor(portalService) {
        this.portalService = portalService;
    }
    async getDashboard(userId, period) {
        const data = await this.portalService.getDashboard(userId, period);
        return { success: true, data, message: 'Sales rep dashboard retrieved.' };
    }
    async getMyCustomers(userId, page, limit, search, status, sortBy, order) {
        return this.portalService.getMyCustomers(userId, { page, limit, search, status, sortBy, order });
    }
    async getMyCustomerDetail(userId, customerId) {
        const data = await this.portalService.getMyCustomerDetail(userId, customerId);
        return { success: true, data, message: 'Customer portfolio detail retrieved.' };
    }
    async getMySales(userId, page, limit, customerId, fromDate, toDate) {
        const data = await this.portalService.getMySales(userId, { page, limit, customerId, fromDate, toDate });
        return { success: true, data, message: 'Sales summary retrieved.' };
    }
    async getMyEarnings(userId, page, limit, status, fromDate, toDate) {
        const data = await this.portalService.getMyEarnings(userId, { page, limit, status, fromDate, toDate });
        return { success: true, data, message: 'Commission earnings retrieved.' };
    }
    async getProfile(userId) {
        const data = await this.portalService.getProfile(userId);
        return { success: true, data, message: 'Profile retrieved.' };
    }
    async updateProfile(userId, dto) {
        const data = await this.portalService.updateProfile(userId, dto);
        return { success: true, data, message: 'Profile updated.' };
    }
    async changeUsername(userId, dto) {
        const data = await this.portalService.changeUsername(userId, dto.newUsername);
        return { success: true, data, message: 'Username updated successfully.' };
    }
    async changePassword(userId, dto) {
        const data = await this.portalService.changePassword(userId, dto.currentPassword, dto.newPassword, dto.confirmPassword);
        return { success: true, data, message: 'Password changed successfully.' };
    }
    async getIdDocument(userId, res) {
        const doc = await this.portalService.getIdDocumentFile(userId);
        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.fileName)}"`);
        res.setHeader('Cache-Control', 'no-store');
        return res.sendFile(doc.fullPath);
    }
};
exports.SalesRepPortalController = SalesRepPortalController;
__decorate([
    openapi.ApiQuery({ name: "period", required: false }),
    (0, common_1.Get)('dashboard'),
    (0, swagger_1.ApiOperation)({ summary: 'Get authenticated sales representative dashboard KPIs and trends' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Query)('period')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "getDashboard", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "sortBy", required: false }),
    openapi.ApiQuery({ name: "order", required: false }),
    (0, common_1.Get)('customers'),
    (0, swagger_1.ApiOperation)({ summary: 'List customers attributed to the authenticated sales representative' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('limit')),
    __param(3, (0, common_1.Query)('search')),
    __param(4, (0, common_1.Query)('status')),
    __param(5, (0, common_1.Query)('sortBy')),
    __param(6, (0, common_1.Query)('order')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, Number, String, String, String, String]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "getMyCustomers", null);
__decorate([
    (0, common_1.Get)('customers/:customerId'),
    (0, swagger_1.ApiOperation)({ summary: 'Get attributed customer profile and order history' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Param)('customerId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "getMyCustomerDetail", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "customerId", required: false }),
    openapi.ApiQuery({ name: "fromDate", required: false }),
    openapi.ApiQuery({ name: "toDate", required: false }),
    (0, common_1.Get)('sales'),
    (0, swagger_1.ApiOperation)({ summary: 'Get sales orders and collected revenue for attributed customers' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('limit')),
    __param(3, (0, common_1.Query)('customerId')),
    __param(4, (0, common_1.Query)('fromDate')),
    __param(5, (0, common_1.Query)('toDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, Number, String, String, String]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "getMySales", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "fromDate", required: false }),
    openapi.ApiQuery({ name: "toDate", required: false }),
    (0, common_1.Get)('earnings'),
    (0, swagger_1.ApiOperation)({ summary: 'Get commission accruals, balances, and settlement history' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('limit')),
    __param(3, (0, common_1.Query)('status')),
    __param(4, (0, common_1.Query)('fromDate')),
    __param(5, (0, common_1.Query)('toDate')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, Number, String, String, String]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "getMyEarnings", null);
__decorate([
    (0, common_1.Get)('profile'),
    (0, swagger_1.ApiOperation)({ summary: 'Get authenticated sales representative profile' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "getProfile", null);
__decorate([
    (0, common_1.Put)('profile'),
    (0, swagger_1.ApiOperation)({ summary: 'Update safe personal contact fields on sales representative profile' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, UpdateSelfProfileDto]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "updateProfile", null);
__decorate([
    (0, common_1.Put)('profile/username'),
    (0, swagger_1.ApiOperation)({ summary: 'Change authenticated sales representative login username' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ChangeRepUsernameDto]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "changeUsername", null);
__decorate([
    (0, common_1.Put)('profile/password'),
    (0, swagger_1.ApiOperation)({ summary: 'Change authenticated sales representative password' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ChangeRepPasswordDto]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "changePassword", null);
__decorate([
    (0, common_1.Get)('profile/id-document'),
    (0, swagger_1.ApiOperation)({ summary: 'Securely view own identification document' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], SalesRepPortalController.prototype, "getIdDocument", null);
exports.SalesRepPortalController = SalesRepPortalController = __decorate([
    (0, swagger_1.ApiTags)('Sales Representative Portal'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.SALES_REP),
    (0, common_1.Controller)({ path: 'rep-portal', version: '1' }),
    __metadata("design:paramtypes", [sales_rep_portal_service_1.SalesRepPortalService])
], SalesRepPortalController);
//# sourceMappingURL=sales-rep-portal.controller.js.map