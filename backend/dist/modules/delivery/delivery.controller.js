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
exports.DeliveryController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const delivery_service_1 = require("./delivery.service");
let DeliveryController = class DeliveryController {
    constructor(svc) {
        this.svc = svc;
    }
    async findAll(q, user) {
        return this.svc.findAll(q, user);
    }
    async stats(user) {
        return { success: true, data: await this.svc.getStats(user), message: 'Stats' };
    }
    async drivers() {
        return { success: true, data: await this.svc.listDrivers(), message: 'Drivers retrieved' };
    }
    async create(body, uid) {
        return { success: true, data: await this.svc.create(body, uid), message: 'Delivery created' };
    }
    async findOne(id, user) {
        return { success: true, data: await this.svc.findOne(id, user), message: 'Retrieved' };
    }
    async dispatch(id, user) {
        return { success: true, data: await this.svc.dispatch(id, user), message: 'Dispatched' };
    }
    async complete(id, body, user) {
        return { success: true, data: await this.svc.complete(id, body, user), message: 'Delivery completed with POD' };
    }
    async fail(id, body, user) {
        return { success: true, data: await this.svc.fail(id, body, user), message: 'Delivery failure recorded' };
    }
};
exports.DeliveryController = DeliveryController;
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.STORE_KEEPER, client_1.UserRole.DELIVERY_DRIVER),
    (0, swagger_1.ApiOperation)({ summary: 'List deliveries (scoped to assigned driver for DELIVERY_DRIVER)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto, Object]),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('stats'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.STORE_KEEPER, client_1.UserRole.DELIVERY_DRIVER),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "stats", null);
__decorate([
    (0, common_1.Get)('drivers'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.SALES_REP),
    (0, swagger_1.ApiOperation)({ summary: 'List active delivery drivers for assignment' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "drivers", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.SALES_REP),
    (0, swagger_1.ApiOperation)({ summary: 'Create delivery record for a PACKED/CONFIRMED order' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.SALES_REP, client_1.UserRole.STORE_KEEPER, client_1.UserRole.DELIVERY_DRIVER),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "findOne", null);
__decorate([
    (0, common_1.Put)(':id/dispatch'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.DELIVERY_DRIVER),
    (0, swagger_1.ApiOperation)({ summary: 'Dispatch delivery (transitions Delivery and Order to OUT_FOR_DELIVERY)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "dispatch", null);
__decorate([
    (0, common_1.Put)(':id/complete'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.DELIVERY_DRIVER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Complete delivery with Proof of Delivery (POD), consume reserved stock, and establish Customer Receivable invoice' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "complete", null);
__decorate([
    (0, common_1.Put)(':id/fail'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.DELIVERY_DRIVER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Report failed delivery attempt' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], DeliveryController.prototype, "fail", null);
exports.DeliveryController = DeliveryController = __decorate([
    (0, swagger_1.ApiTags)('Delivery'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'delivery', version: '1' }),
    __metadata("design:paramtypes", [delivery_service_1.DeliveryService])
], DeliveryController);
//# sourceMappingURL=delivery.controller.js.map