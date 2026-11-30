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
exports.PurchasingRequestsController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const purchasing_requests_service_1 = require("./purchasing-requests.service");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const client_1 = require("@prisma/client");
let PurchasingRequestsController = class PurchasingRequestsController {
    constructor(service) {
        this.service = service;
    }
    async createRequest(req, data) {
        const result = await this.service.createRequest(req.user.id, data);
        return { success: true, data: result, message: 'Purchasing request created' };
    }
    async getRequestsForManager(filters) {
        const data = await this.service.getRequestsForManager(filters);
        return { success: true, data, message: 'Requests retrieved' };
    }
    async getRequestDetails(id) {
        const data = await this.service.getRequestDetails(id);
        return { success: true, data, message: 'Request retrieved' };
    }
    async acceptCounterproposal(id, req, body) {
        const data = await this.service.acceptCounterproposal(id, req.user.id, body.notes);
        return { success: true, data, message: 'Counterproposal accepted' };
    }
    async rejectCounterproposal(id, req, body) {
        const data = await this.service.rejectCounterproposal(id, req.user.id, body.reason);
        return { success: true, data, message: 'Counterproposal rejected' };
    }
    async getStatistics(supplierId) {
        const data = await this.service.getRequestStatistics(supplierId);
        return { success: true, data, message: 'Statistics retrieved' };
    }
    async approveRequest(id, req) {
        const data = await this.service.managerApproveRequest(id, req.user.id);
        return { success: true, data, message: 'Request approved successfully' };
    }
    async managerRejectRequest(id, req, body) {
        const data = await this.service.managerRejectRequest(id, req.user.id, body.reason);
        return { success: true, data, message: 'Request rejected' };
    }
    async createPurchaseOrder(id) {
        const data = await this.service.createPurchaseOrder(id);
        return { success: true, data, message: 'Purchase Order created successfully' };
    }
    async getRequestsForSupplier(req) {
        const data = await this.service.getRequestsForSupplier(req.user.id);
        return { success: true, data, message: 'Requests retrieved' };
    }
    async getRequestForSupplier(req, id) {
        const data = await this.service.getRequestForSupplier(req.user.id, id);
        return { success: true, data, message: 'Request retrieved' };
    }
    async acceptRequest(req, id, body) {
        const data = await this.service.acceptRequest(req.user.id, id, body.notes);
        return { success: true, data, message: 'Request accepted' };
    }
    async supplierRejectRequest(req, id, body) {
        const data = await this.service.rejectRequest(req.user.id, id, body.reason);
        return { success: true, data, message: 'Request rejected' };
    }
    async counterpropose(req, id, body) {
        const data = await this.service.counterpropose(req.user.id, id, body);
        return { success: true, data, message: 'Counterproposal submitted' };
    }
};
exports.PurchasingRequestsController = PurchasingRequestsController;
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create purchasing request to supplier' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "createRequest", null);
__decorate([
    (0, common_1.Get)('manager/all'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get all purchasing requests (manager view)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "getRequestsForManager", null);
__decorate([
    (0, common_1.Get)('manager/:id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get request details (manager view)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "getRequestDetails", null);
__decorate([
    (0, common_1.Put)('manager/:id/accept-counterproposal'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Accept supplier counterproposal' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Request)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "acceptCounterproposal", null);
__decorate([
    (0, common_1.Put)('manager/:id/reject-counterproposal'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Reject supplier counterproposal' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Request)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "rejectCounterproposal", null);
__decorate([
    openapi.ApiQuery({ name: "supplierId", required: false }),
    (0, common_1.Get)('manager/statistics'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get request statistics' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('supplierId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "getStatistics", null);
__decorate([
    (0, common_1.Put)('manager/:id/approve'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Final manager approval (only after supplier acceptance)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "approveRequest", null);
__decorate([
    (0, common_1.Put)('manager/:id/reject'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Manager reject request' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Request)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "managerRejectRequest", null);
__decorate([
    (0, common_1.Post)('manager/:id/create-purchase-order'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create official Purchase Order from approved request' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "createPurchaseOrder", null);
__decorate([
    (0, common_1.Get)('supplier/my-requests'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.SUPPLIER),
    (0, swagger_1.ApiOperation)({ summary: 'Get purchasing requests for logged-in supplier' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "getRequestsForSupplier", null);
__decorate([
    (0, common_1.Get)('supplier/:id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.SUPPLIER),
    (0, swagger_1.ApiOperation)({ summary: 'Get request details (supplier view)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "getRequestForSupplier", null);
__decorate([
    (0, common_1.Put)('supplier/:id/accept'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.SUPPLIER),
    (0, swagger_1.ApiOperation)({ summary: 'Accept purchasing request' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "acceptRequest", null);
__decorate([
    (0, common_1.Put)('supplier/:id/reject'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.SUPPLIER),
    (0, swagger_1.ApiOperation)({ summary: 'Reject purchasing request' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "supplierRejectRequest", null);
__decorate([
    (0, common_1.Put)('supplier/:id/counterpropose'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.SUPPLIER),
    (0, swagger_1.ApiOperation)({ summary: 'Submit counterproposal' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], PurchasingRequestsController.prototype, "counterpropose", null);
exports.PurchasingRequestsController = PurchasingRequestsController = __decorate([
    (0, swagger_1.ApiTags)('Purchasing Requests'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)({ path: 'purchasing-requests', version: '1' }),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [purchasing_requests_service_1.PurchasingRequestsService])
], PurchasingRequestsController);
//# sourceMappingURL=purchasing-requests.controller.js.map