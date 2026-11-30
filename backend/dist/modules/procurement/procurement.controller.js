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
exports.ProcurementController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const procurement_service_1 = require("./procurement.service");
const create_purchase_request_dto_1 = require("./dto/create-purchase-request.dto");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
let ProcurementController = class ProcurementController {
    constructor(procurementService) {
        this.procurementService = procurementService;
    }
    async createRequest(dto, userId) {
        const data = await this.procurementService.createRequest(dto, userId);
        return { success: true, data, message: 'Purchase request created' };
    }
    async findAllRequests(query) {
        return this.procurementService.findAllRequests(query);
    }
    async approveRequest(id, userId) {
        const data = await this.procurementService.approveRequest(id, userId);
        return { success: true, data, message: 'Purchase request approved' };
    }
    async rejectRequest(id, userId, reason) {
        const data = await this.procurementService.rejectRequest(id, userId, reason);
        return { success: true, data, message: 'Purchase request rejected' };
    }
    async createOrder(id) {
        const data = await this.procurementService.createPurchaseOrder(id);
        return { success: true, data, message: 'Purchase order created' };
    }
    async findAllOrders(query) {
        return this.procurementService.findAllOrders(query);
    }
    async getOutstandingPOs() {
        const data = await this.procurementService.getOutstandingPOs();
        return { success: true, data, message: 'Outstanding POs retrieved' };
    }
    async getPOForReceiving(id) {
        const data = await this.procurementService.getPOForReceiving(id);
        return { success: true, data, message: 'PO details retrieved' };
    }
};
exports.ProcurementController = ProcurementController;
__decorate([
    (0, common_1.Post)('requests'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create a purchase request' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_purchase_request_dto_1.CreatePurchaseRequestDto, String]),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "createRequest", null);
__decorate([
    (0, common_1.Get)('requests'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'List all purchase requests' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "findAllRequests", null);
__decorate([
    (0, common_1.Put)('requests/:id/approve'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Approve a purchase request' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "approveRequest", null);
__decorate([
    (0, common_1.Put)('requests/:id/reject'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Reject a purchase request' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)('reason')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "rejectRequest", null);
__decorate([
    (0, common_1.Post)('requests/:id/create-order'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Convert approved request to purchase order' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "createOrder", null);
__decorate([
    (0, common_1.Get)('orders'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.ACCOUNTANT, client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'List all purchase orders' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "findAllOrders", null);
__decorate([
    (0, common_1.Get)('orders/outstanding'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'Get outstanding purchase orders for receiving' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "getOutstandingPOs", null);
__decorate([
    (0, common_1.Get)('orders/:id/for-receiving'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'Get purchase order details for receiving' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ProcurementController.prototype, "getPOForReceiving", null);
exports.ProcurementController = ProcurementController = __decorate([
    (0, swagger_1.ApiTags)('Procurement'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'procurement', version: '1' }),
    __metadata("design:paramtypes", [procurement_service_1.ProcurementService])
], ProcurementController);
//# sourceMappingURL=procurement.controller.js.map