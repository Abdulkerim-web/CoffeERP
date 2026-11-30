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
exports.RoastingController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const roasting_service_1 = require("./roasting.service");
let RoastingController = class RoastingController {
    constructor(svc) {
        this.svc = svc;
    }
    async getOrderQueue() {
        const data = await this.svc.getApprovedOrderQueue();
        return { success: true, data, message: 'Approved order production queue retrieved' };
    }
    async stats() {
        return { success: true, data: await this.svc.getStats(), message: 'Stats retrieved' };
    }
    async getDashboard() {
        return { success: true, data: await this.svc.getRoasterDashboard(), message: 'Roaster dashboard retrieved' };
    }
    async getEligibleLots(originId) {
        const data = await this.svc.getEligibleGreenLots(originId);
        return { success: true, data, message: 'Eligible green coffee lots retrieved' };
    }
    async getBatches(q) {
        return this.svc.getBatches(q);
    }
    async getBatch(batchId) {
        const data = await this.svc.findOneBatch(batchId);
        return { success: true, data, message: 'Batch retrieved' };
    }
    async findAll(q) {
        return this.svc.findAll(q);
    }
    async findOne(id) {
        return { success: true, data: await this.svc.findOne(id), message: 'Job retrieved' };
    }
    async create(body, uid) {
        const data = await this.svc.create(body, uid);
        return { success: true, data, message: 'Roasting job created successfully' };
    }
    async assignLots(id, lots) {
        return this.svc.assignLotsToJob(id, lots);
    }
    async cancelJob(id, reason, userId) {
        return this.svc.cancelRoastingJob(id, userId, reason);
    }
    async startBatch(id, body) {
        const data = await this.svc.startBatch(id, body);
        return { success: true, data, message: 'Roasting batch started' };
    }
    async completeBatch(batchId, body) {
        const data = await this.svc.completeBatch(batchId, body);
        return { success: true, data, message: data?.message || 'Roasting batch completed' };
    }
};
exports.RoastingController = RoastingController;
__decorate([
    (0, common_1.Get)('order-queue'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get approved customer orders awaiting production with green coffee requirement calculations' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "getOrderQueue", null);
__decorate([
    (0, common_1.Get)('stats'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get overall roasting production and yield statistics' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "stats", null);
__decorate([
    (0, common_1.Get)('dashboard'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get comprehensive Roaster production workspace dashboard data' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "getDashboard", null);
__decorate([
    openapi.ApiQuery({ name: "originId", required: false }),
    (0, common_1.Get)('eligible-lots'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get eligible green coffee lots that have completed final Storekeeper acceptance' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('originId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "getEligibleLots", null);
__decorate([
    (0, common_1.Get)('batches'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List roasting batches with yield and loss metrics' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "getBatches", null);
__decorate([
    (0, common_1.Get)('batches/:batchId'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get roasting batch detail' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('batchId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "getBatch", null);
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List roasting jobs' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get roasting job detail' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create a roasting job with optional immediate green coffee allocation' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "create", null);
__decorate([
    (0, common_1.Post)(':id/assign-lots'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.HEAD_ROASTER),
    (0, swagger_1.ApiOperation)({ summary: 'Assign and reserve green coffee lots for a roasting job (Storekeeper issue)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('lots')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Array]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "assignLots", null);
__decorate([
    (0, common_1.Post)(':id/cancel'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER),
    (0, swagger_1.ApiOperation)({ summary: 'Cancel a roasting job, synchronize linked handover, release reserved green coffee inventory, and notify Storekeeper' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('reason')),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "cancelJob", null);
__decorate([
    (0, common_1.Post)(':id/batch/start'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER),
    (0, swagger_1.ApiOperation)({ summary: 'Start a roasting batch for a job' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "startBatch", null);
__decorate([
    (0, common_1.Put)('batch/:batchId/complete'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Complete a roasting batch, record actual output, deduct green stock, and register roasted lot' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('batchId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], RoastingController.prototype, "completeBatch", null);
exports.RoastingController = RoastingController = __decorate([
    (0, swagger_1.ApiTags)('Roasting'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'roasting', version: '1' }),
    __metadata("design:paramtypes", [roasting_service_1.RoastingService])
], RoastingController);
//# sourceMappingURL=roasting.controller.js.map