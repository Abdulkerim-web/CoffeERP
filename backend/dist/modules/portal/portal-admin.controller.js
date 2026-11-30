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
exports.PortalAdminController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const portal_admin_service_1 = require("./portal-admin.service");
const portal_admin_create_price_dto_1 = require("./dto/portal-admin-create-price.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
let PortalAdminController = class PortalAdminController {
    constructor(service) {
        this.service = service;
    }
    async listCustomers(search) {
        const data = await this.service.listCustomersWithPortalStatus(search);
        return { success: true, data, message: 'Customers retrieved' };
    }
    async togglePortalAccess(id, dto) {
        const data = await this.service.togglePortalAccess(id, dto);
        return { success: true, data, message: `Portal access ${dto.portalIsActive ? 'enabled' : 'disabled'}` };
    }
    async listPortalUsers(id) {
        const data = await this.service.listPortalUsers(id);
        return { success: true, data, message: 'Portal users retrieved' };
    }
    async createPortalUser(id, dto) {
        const data = await this.service.createPortalUser(id, dto);
        return { success: true, data, message: 'Portal user created' };
    }
    async resetPortalUserPassword(id, newPassword) {
        await this.service.resetPortalUserPassword(id, newPassword);
        return { success: true, data: null, message: 'Password reset successfully' };
    }
    async deactivatePortalUser(id) {
        await this.service.deactivatePortalUser(id);
        return { success: true, data: null, message: 'Portal user deactivated' };
    }
    async listOrigins() {
        const data = await this.service.listOrigins();
        return { success: true, data, message: 'Origins retrieved' };
    }
    async toggleOriginVisibility(id, isPortalVisible) {
        const data = await this.service.toggleOriginVisibility(id, isPortalVisible);
        return { success: true, data, message: 'Origin visibility updated' };
    }
    async updateOriginDisplayName(id, portalDisplayName) {
        const data = await this.service.updateOriginDisplayName(id, portalDisplayName);
        return { success: true, data, message: 'Display name updated' };
    }
    async listPrices(originId) {
        const data = await this.service.listPrices(originId);
        return { success: true, data, message: 'Prices retrieved' };
    }
    async getCoverage() {
        const data = await this.service.getPricingCoverage();
        return { success: true, data, message: 'Pricing coverage retrieved' };
    }
    async createPrice(dto) {
        const data = await this.service.createPrice(dto);
        return { success: true, data, message: 'Price entry created' };
    }
    async updatePrice(id, dto) {
        const data = await this.service.updatePrice(id, dto);
        return { success: true, data, message: 'Price updated' };
    }
    async deactivatePrice(id) {
        const data = await this.service.deactivatePrice(id);
        return { success: true, data, message: 'Price deactivated' };
    }
};
exports.PortalAdminController = PortalAdminController;
__decorate([
    openapi.ApiQuery({ name: "search", required: false }),
    (0, common_1.Get)('customers'),
    (0, swagger_1.ApiOperation)({ summary: 'List customers with portal access status' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "listCustomers", null);
__decorate([
    (0, common_1.Patch)('customers/:id/portal-access'),
    (0, swagger_1.ApiOperation)({ summary: 'Enable or disable customer portal access' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, portal_admin_create_price_dto_1.PortalAdminToggleAccessDto]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "togglePortalAccess", null);
__decorate([
    (0, common_1.Get)('customers/:id/portal-users'),
    (0, swagger_1.ApiOperation)({ summary: 'List portal user accounts for a customer' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "listPortalUsers", null);
__decorate([
    (0, common_1.Post)('customers/:id/portal-users'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create a portal login account for a customer' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, portal_admin_create_price_dto_1.PortalAdminCreateUserDto]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "createPortalUser", null);
__decorate([
    (0, common_1.Post)('portal-users/:id/reset-password'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Reset portal user password' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('newPassword')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "resetPortalUserPassword", null);
__decorate([
    (0, common_1.Patch)('portal-users/:id/deactivate'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Deactivate a portal user account' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "deactivatePortalUser", null);
__decorate([
    (0, common_1.Get)('origins'),
    (0, swagger_1.ApiOperation)({ summary: 'List coffee origins with portal visibility status' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "listOrigins", null);
__decorate([
    (0, common_1.Patch)('origins/:id/visibility'),
    (0, swagger_1.ApiOperation)({ summary: 'Toggle portal visibility of a coffee origin' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('isPortalVisible')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Boolean]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "toggleOriginVisibility", null);
__decorate([
    (0, common_1.Patch)('origins/:id/display-name'),
    (0, swagger_1.ApiOperation)({ summary: 'Set the portal display name for a coffee origin' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('portalDisplayName')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "updateOriginDisplayName", null);
__decorate([
    openapi.ApiQuery({ name: "originId", required: false }),
    (0, common_1.Get)('prices'),
    (0, swagger_1.ApiOperation)({ summary: 'List portal price list entries' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('originId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "listPrices", null);
__decorate([
    (0, common_1.Get)('coverage'),
    (0, swagger_1.ApiOperation)({ summary: 'Get pricing coverage matrix and missing configurations per origin' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "getCoverage", null);
__decorate([
    (0, common_1.Post)('prices'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Add or replace a portal price entry' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [portal_admin_create_price_dto_1.PortalAdminCreatePriceDto]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "createPrice", null);
__decorate([
    (0, common_1.Patch)('prices/:id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Update a portal price entry' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, portal_admin_create_price_dto_1.PortalAdminUpdatePriceDto]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "updatePrice", null);
__decorate([
    (0, common_1.Delete)('prices/:id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Deactivate a portal price entry' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PortalAdminController.prototype, "deactivatePrice", null);
exports.PortalAdminController = PortalAdminController = __decorate([
    (0, swagger_1.ApiTags)('Portal Admin'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.ACCOUNTANT),
    (0, common_1.Controller)({ path: 'portal-admin', version: '1' }),
    __metadata("design:paramtypes", [portal_admin_service_1.PortalAdminService])
], PortalAdminController);
//# sourceMappingURL=portal-admin.controller.js.map