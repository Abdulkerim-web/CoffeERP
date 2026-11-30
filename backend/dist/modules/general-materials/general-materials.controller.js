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
exports.GeneralMaterialsController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const path = require("path");
const crypto = require("crypto");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const general_materials_service_1 = require("./general-materials.service");
let GeneralMaterialsController = class GeneralMaterialsController {
    constructor(svc) {
        this.svc = svc;
    }
    async getSummary() {
        const data = await this.svc.getMaterialsSummary();
        return { success: true, data, message: 'Summary retrieved.' };
    }
    async findAll(category, search, lowStockOnly) {
        const data = await this.svc.findAllMaterials({ category, search, lowStockOnly });
        return { success: true, data, message: 'Materials retrieved.' };
    }
    async createMaterial(body, userId) {
        const data = await this.svc.createMaterial(body, userId);
        return { success: true, data, message: 'Material item created.' };
    }
    async findPurchases(page, limit, status, search) {
        return this.svc.findAllPurchases({ page, limit, status, search });
    }
    async createPurchase(body, userId, file) {
        const data = await this.svc.createPurchase(body, userId, file);
        return { success: true, data, message: 'Material purchase submitted for Manager approval.' };
    }
    async approvePurchase(id, managerId) {
        const data = await this.svc.approvePurchase(id, managerId);
        return { success: true, data, message: 'Material purchase approved and added to inventory.' };
    }
    async rejectPurchase(id, reason, managerId) {
        const data = await this.svc.rejectOrReturnPurchase(id, managerId, 'REJECTED', reason);
        return { success: true, data, message: 'Material purchase rejected.' };
    }
    async returnPurchase(id, reason, managerId) {
        const data = await this.svc.rejectOrReturnPurchase(id, managerId, 'RETURNED', reason);
        return { success: true, data, message: 'Material purchase returned for correction.' };
    }
    async consume(id, body, userId) {
        const data = await this.svc.consumeMaterial(id, Number(body.quantity), userId, body.reference, body.notes);
        return { success: true, data, message: 'Material consumption recorded.' };
    }
    async getMovements(page, limit, materialId) {
        return this.svc.getMovements({ page, limit, materialId });
    }
};
exports.GeneralMaterialsController = GeneralMaterialsController;
__decorate([
    (0, common_1.Get)('summary'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Get general materials inventory & procurement summary' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "getSummary", null);
__decorate([
    openapi.ApiQuery({ name: "category", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    openapi.ApiQuery({ name: "lowStockOnly", required: false }),
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'List general materials inventory' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('category')),
    __param(1, (0, common_1.Query)('search')),
    __param(2, (0, common_1.Query)('lowStockOnly')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Create a new general material item' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "createMaterial", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    (0, common_1.Get)('purchases'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'List general material purchases' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('status')),
    __param(3, (0, common_1.Query)('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, String, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "findPurchases", null);
__decorate([
    (0, common_1.Post)('purchases'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('document', {
        storage: (0, multer_1.diskStorage)({
            destination: general_materials_service_1.MATERIAL_UPLOAD_DIR,
            filename: (_req, file, cb) => {
                const ext = path.extname(file.originalname).toLowerCase() || '.bin';
                cb(null, `mat-inv-${Date.now()}-${crypto.randomUUID()}${ext}`);
            },
        }),
        limits: { fileSize: 5 * 1024 * 1024 },
    })),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Record a general material purchase and submit for Manager approval' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "createPurchase", null);
__decorate([
    (0, common_1.Post)('purchases/:id/approve'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Manager approves material purchase and posts to inventory' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "approvePurchase", null);
__decorate([
    (0, common_1.Post)('purchases/:id/reject'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Manager rejects material purchase' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('reason')),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "rejectPurchase", null);
__decorate([
    (0, common_1.Post)('purchases/:id/return'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Manager returns material purchase for correction' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('reason')),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "returnPurchase", null);
__decorate([
    (0, common_1.Post)(':id/consume'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Issue or consume general material from inventory' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "consume", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "materialId", required: false }),
    (0, common_1.Get)('movements'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'List material stock movements' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('materialId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, String]),
    __metadata("design:returntype", Promise)
], GeneralMaterialsController.prototype, "getMovements", null);
exports.GeneralMaterialsController = GeneralMaterialsController = __decorate([
    (0, swagger_1.ApiTags)('General Materials Procurement & Inventory'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'general-materials', version: '1' }),
    __metadata("design:paramtypes", [general_materials_service_1.GeneralMaterialsService])
], GeneralMaterialsController);
//# sourceMappingURL=general-materials.controller.js.map