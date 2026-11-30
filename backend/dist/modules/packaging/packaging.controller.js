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
exports.PackagingController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const packaging_service_1 = require("./packaging.service");
const create_packaging_job_dto_1 = require("./dto/create-packaging-job.dto");
const complete_packaging_job_dto_1 = require("./dto/complete-packaging-job.dto");
const replenish_material_dto_1 = require("./dto/replenish-material.dto");
let PackagingController = class PackagingController {
    constructor(svc) {
        this.svc = svc;
    }
    async stats() {
        const data = await this.svc.getStats();
        return { success: true, data, message: 'Packaging statistics retrieved' };
    }
    async sizes() {
        const data = await this.svc.getPackageSizes();
        return { success: true, data, message: 'Package sizes retrieved' };
    }
    async materials() {
        const data = await this.svc.getPackagingMaterials();
        return { success: true, data, message: 'Packaging materials inventory retrieved' };
    }
    async replenishMaterial(id, dto) {
        const data = await this.svc.replenishPackagingMaterial(id, dto);
        return { success: true, data, message: 'Packaging material stock replenished successfully' };
    }
    async getEligibleLots(productForm, originId, roastLevel) {
        const data = await this.svc.getEligibleBulkLots(productForm || 'WHOLE_BEAN', originId, roastLevel);
        return { success: true, data, message: 'Eligible bulk coffee lots retrieved' };
    }
    async findAll(query) {
        return this.svc.findAll(query);
    }
    async findOne(id) {
        const data = await this.svc.findOne(id);
        return { success: true, data, message: 'Packaging job retrieved' };
    }
    async getTraceability(id) {
        const data = await this.svc.getTraceability(id);
        return { success: true, data, message: '5-tier traceability genealogy retrieved' };
    }
    async create(dto, userId) {
        const data = await this.svc.create(dto, userId);
        return { success: true, data, message: 'Packaging job scheduled and bulk coffee reserved successfully' };
    }
    async assignLots(id, lots) {
        const data = await this.svc.assignLotsToJob(id, lots);
        return { success: true, data, message: 'Bulk coffee lots assigned to packaging job' };
    }
    async startJob(id, notes) {
        const data = await this.svc.startJob(id, notes);
        return { success: true, data, message: 'Packaging job started' };
    }
    async complete(id, dto, userId) {
        const data = await this.svc.complete(id, dto, userId);
        return { success: true, data, message: 'Packaging job completed and finished goods lot registered' };
    }
    async cancel(id) {
        const data = await this.svc.cancel(id);
        return { success: true, data, message: 'Packaging job cancelled and reserved stock released' };
    }
};
exports.PackagingController = PackagingController;
__decorate([
    (0, common_1.Get)('stats'),
    (0, swagger_1.ApiOperation)({ summary: 'Get overall packaging operations, materials, and finished goods statistics' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "stats", null);
__decorate([
    (0, common_1.Get)('package-sizes'),
    (0, swagger_1.ApiOperation)({ summary: 'Get active packaging sizes (500g, 1kg, 2kg, 5kg)' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "sizes", null);
__decorate([
    (0, common_1.Get)('materials'),
    (0, swagger_1.ApiOperation)({ summary: 'Get packaging materials inventory (Transparent plastic and Standard packaging)' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "materials", null);
__decorate([
    (0, common_1.Post)('materials/:id/replenish'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Replenish packaging material stock (Storekeeper only)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, replenish_material_dto_1.ReplenishMaterialDto]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "replenishMaterial", null);
__decorate([
    openapi.ApiQuery({ name: "originId", required: false }),
    openapi.ApiQuery({ name: "roastLevel", required: false }),
    (0, common_1.Get)('eligible-bulk-lots'),
    (0, swagger_1.ApiOperation)({ summary: 'Get eligible bulk coffee lots (ROASTED or GROUND) for packaging' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('productForm')),
    __param(1, (0, common_1.Query)('originId')),
    __param(2, (0, common_1.Query)('roastLevel')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "getEligibleLots", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'List packaging jobs with optional filters' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get packaging job detail with source lots and finished goods output' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':id/traceability'),
    (0, swagger_1.ApiOperation)({ summary: 'Get 5-tier production traceability genealogy for packaging job' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "getTraceability", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Create and schedule packaging job with atomic bulk coffee reservation (Storekeeper only)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_packaging_job_dto_1.CreatePackagingJobDto, String]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "create", null);
__decorate([
    (0, common_1.Post)(':id/assign-lots'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Assign and reserve bulk coffee lots to an existing PENDING packaging job (Storekeeper only)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('lots')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Array]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "assignLots", null);
__decorate([
    (0, common_1.Post)(':id/start'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Start a packaging job (transition to IN_PROGRESS, Storekeeper only)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('notes')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "startJob", null);
__decorate([
    (0, common_1.Put)(':id/complete'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Complete packaging job (Storekeeper only)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, complete_packaging_job_dto_1.CompletePackagingJobDto, String]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "complete", null);
__decorate([
    (0, common_1.Post)(':id/cancel'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Cancel packaging job and release reserved bulk coffee inventory (Storekeeper only)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], PackagingController.prototype, "cancel", null);
exports.PackagingController = PackagingController = __decorate([
    (0, swagger_1.ApiTags)('Packaging'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.Controller)({ path: 'packaging', version: '1' }),
    __metadata("design:paramtypes", [packaging_service_1.PackagingService])
], PackagingController);
//# sourceMappingURL=packaging.controller.js.map