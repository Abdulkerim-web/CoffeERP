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
exports.InventoryController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const inventory_service_1 = require("./inventory.service");
let InventoryController = class InventoryController {
    constructor(svc) {
        this.svc = svc;
    }
    async findAll(q) { return this.svc.findAllLots(q); }
    async getSummary() { return { success: true, data: await this.svc.getSummary(), message: 'Summary retrieved' }; }
    async getWarehouses() { return { success: true, data: await this.svc.getWarehouses(), message: 'Warehouses retrieved' }; }
    async getOrigins() { return { success: true, data: await this.svc.getOrigins(), message: 'Origins retrieved' }; }
    async getReserveStockStatus() {
        return { success: true, data: await this.svc.getReserveStockStatus(), message: 'Reserve stock status retrieved' };
    }
    async getReplenishmentRecommendations() {
        return { success: true, data: await this.svc.getReplenishmentRecommendations(), message: 'Replenishment recommendations generated' };
    }
    async getReserveTargets() {
        return { success: true, data: await this.svc.getReserveTargets(), message: 'Reserve targets retrieved' };
    }
    async createReserveTarget(body) {
        return { success: true, data: await this.svc.createReserveTarget(body.originId, body.roastLevel, body.targetKg, body.description), message: 'Reserve target created' };
    }
    async updateReserveTarget(id, body) {
        return { success: true, data: await this.svc.updateReserveTarget(id, body.targetKg, body.description), message: 'Reserve target updated' };
    }
    async allocateInventory(body) {
        return { success: true, data: await this.svc.allocateInventoryFIFO(body.originId, body.roastLevel, body.quantityKg), message: 'Inventory allocated (FIFO)' };
    }
    async create(body) { return { success: true, data: await this.svc.createLot(body), message: 'Inventory lot created' }; }
    async findOne(id) { return { success: true, data: await this.svc.findOneLot(id), message: 'Lot retrieved' }; }
    async adjust(id, body) {
        return { success: true, data: await this.svc.adjustStock(id, body.adjustment, body.reason), message: 'Stock adjusted' };
    }
};
exports.InventoryController = InventoryController;
__decorate([
    (0, common_1.Get)(),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('summary'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "getSummary", null);
__decorate([
    (0, common_1.Get)('warehouses'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "getWarehouses", null);
__decorate([
    (0, common_1.Get)('origins'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "getOrigins", null);
__decorate([
    (0, common_1.Get)('reserve-stock/status'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "getReserveStockStatus", null);
__decorate([
    (0, common_1.Get)('reserve-stock/recommendations'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "getReplenishmentRecommendations", null);
__decorate([
    (0, common_1.Get)('reserve-stock/targets'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "getReserveTargets", null);
__decorate([
    (0, common_1.Post)('reserve-stock/targets'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "createReserveTarget", null);
__decorate([
    (0, common_1.Put)('reserve-stock/targets/:id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "updateReserveTarget", null);
__decorate([
    (0, common_1.Post)('reserve-stock/allocate'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.HEAD_ROASTER),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "allocateInventory", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create initial / opening inventory lot (Storekeeper only)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "findOne", null);
__decorate([
    (0, common_1.Put)(':id/adjust'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Adjust stock quantity (Storekeeper only)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "adjust", null);
exports.InventoryController = InventoryController = __decorate([
    (0, swagger_1.ApiTags)('Inventory'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'inventory', version: '1' }),
    __metadata("design:paramtypes", [inventory_service_1.InventoryService])
], InventoryController);
//# sourceMappingURL=inventory.controller.js.map