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
exports.OrdersController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const orders_service_1 = require("./orders.service");
const create_order_dto_1 = require("./dto/create-order.dto");
const approve_order_dto_1 = require("./dto/approve-order.dto");
const reject_order_dto_1 = require("./dto/reject-order.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
let OrdersController = class OrdersController {
    constructor(ordersService) {
        this.ordersService = ordersService;
    }
    async getStats() {
        const data = await this.ordersService.getStats();
        return { success: true, data, message: 'Sales statistics retrieved' };
    }
    async getFinishedGoodsAvailability(productForm, originId, roastLevel, packageSizeId, packagingMaterialId, quantity) {
        const data = await this.ordersService.getFinishedGoodsAvailability({
            productForm,
            originId,
            roastLevel,
            packageSizeId,
            packagingMaterialId,
            quantity: quantity ? Number(quantity) : undefined,
        });
        return { success: true, data, message: 'Finished goods availability retrieved' };
    }
    async create(dto, userId) {
        const data = await this.ordersService.create(dto, userId);
        return { success: true, data, message: 'Sales order created successfully' };
    }
    async findAll(query, user) {
        return this.ordersService.findAll(query, user.id, user.role);
    }
    async findOne(id) {
        const data = await this.ordersService.findOne(id);
        return { success: true, data, message: 'Sales order retrieved' };
    }
    async checkFeasibility(id) {
        const data = await this.ordersService.checkFeasibility(id);
        return { success: true, data, message: 'Stock feasibility analysis complete' };
    }
    async submitForApproval(id, userId) {
        const data = await this.ordersService.submitForApproval(id, userId);
        return { success: true, data, message: 'Order submitted for manager approval' };
    }
    async approve(id, dto, managerId) {
        const data = await this.ordersService.approve(id, managerId, dto);
        return { success: true, data, message: 'Order approved and finished goods reserved' };
    }
    async adjustPrice(id, body, managerId) {
        const data = await this.ordersService.adjustLinePrice(id, body.lineItemId, Number(body.unitPrice), managerId, body.reason);
        return { success: true, data, message: 'Order line price explicitly adjusted' };
    }
    async reject(id, dto, managerId) {
        const data = await this.ordersService.reject(id, managerId, dto);
        return { success: true, data, message: 'Order rejected with recorded reason' };
    }
    async cancel(id, reason, userId) {
        const data = await this.ordersService.cancel(id, userId, reason);
        return { success: true, data, message: 'Order cancelled and reserved stock released' };
    }
    async getReservations(id) {
        const data = await this.ordersService.getOrderReservations(id);
        return { success: true, data, message: 'Inventory reservations retrieved' };
    }
};
exports.OrdersController = OrdersController;
__decorate([
    (0, common_1.Get)('stats'),
    (0, swagger_1.ApiOperation)({ summary: 'Get sales KPI summary, revenue, and order status counts' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "getStats", null);
__decorate([
    openapi.ApiQuery({ name: "productForm", required: false }),
    openapi.ApiQuery({ name: "originId", required: false }),
    openapi.ApiQuery({ name: "roastLevel", required: false }),
    openapi.ApiQuery({ name: "packageSizeId", required: false }),
    openapi.ApiQuery({ name: "packagingMaterialId", required: false }),
    openapi.ApiQuery({ name: "quantity", required: false }),
    (0, common_1.Get)('finished-goods-availability'),
    (0, swagger_1.ApiOperation)({ summary: 'Inspect available finished goods stock matching ordered product criteria' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('productForm')),
    __param(1, (0, common_1.Query)('originId')),
    __param(2, (0, common_1.Query)('roastLevel')),
    __param(3, (0, common_1.Query)('packageSizeId')),
    __param(4, (0, common_1.Query)('packagingMaterialId')),
    __param(5, (0, common_1.Query)('quantity')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "getFinishedGoodsAvailability", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.CUSTOMER),
    (0, swagger_1.ApiOperation)({ summary: 'Create a new sales order (DRAFT or PENDING_APPROVAL)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_order_dto_1.CreateOrderDto, String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'List all sales orders with role-based filtering' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get full sales order detail with line items, approvals, and reservations' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':id/feasibility'),
    (0, swagger_1.ApiOperation)({ summary: 'Check stock feasibility and shortage for each order product line' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "checkFeasibility", null);
__decorate([
    (0, common_1.Put)(':id/submit'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP),
    (0, swagger_1.ApiOperation)({ summary: 'Sales Staff: Submit draft order for Manager review & approval' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "submitForApproval", null);
__decorate([
    (0, common_1.Put)(':id/approve'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Manager: Review & approve sales order, atomically reserving finished goods' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, approve_order_dto_1.ApproveOrderDto, String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "approve", null);
__decorate([
    (0, common_1.Put)(':id/adjust-price'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Manager: Explicitly adjust a line item unit price before approval/fulfillment' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "adjustPrice", null);
__decorate([
    (0, common_1.Put)(':id/reject'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Manager: Reject sales order with mandatory rejection reason' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, reject_order_dto_1.RejectOrderDto, String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "reject", null);
__decorate([
    (0, common_1.Put)(':id/cancel'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.CUSTOMER),
    (0, swagger_1.ApiOperation)({ summary: 'Cancel order and safely release all active inventory reservations' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('reason')),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "cancel", null);
__decorate([
    (0, common_1.Get)(':id/reservations'),
    (0, swagger_1.ApiOperation)({ summary: 'Get active inventory reservations for an order' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], OrdersController.prototype, "getReservations", null);
exports.OrdersController = OrdersController = __decorate([
    (0, swagger_1.ApiTags)('Orders'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'orders', version: '1' }),
    __metadata("design:paramtypes", [orders_service_1.OrdersService])
], OrdersController);
//# sourceMappingURL=orders.controller.js.map