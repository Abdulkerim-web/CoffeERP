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
exports.QualityController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const quality_service_1 = require("./quality.service");
const create_inspection_dto_1 = require("./dto/create-inspection.dto");
const create_cupping_dto_1 = require("./dto/create-cupping.dto");
const submit_cupping_score_dto_1 = require("./dto/submit-cupping-score.dto");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
let QualityController = class QualityController {
    constructor(qualityService) {
        this.qualityService = qualityService;
    }
    async createInspection(dto, req) {
        const data = await this.qualityService.createInspection(dto, req.user.id);
        return { success: true, data, message: 'Inspection created' };
    }
    async getDashboard(req) {
        const inspectorId = req.user.role === 'QUALITY_INSPECTOR' ? req.user.id : undefined;
        const data = await this.qualityService.getDashboardStats(inspectorId);
        return { success: true, data, message: 'Dashboard stats retrieved' };
    }
    async getMyInspections(req, query) {
        const data = await this.qualityService.getMyInspections(req.user.id, query);
        return { success: true, data, message: 'My inspections retrieved' };
    }
    async getPendingGRNs() {
        const data = await this.qualityService.getPendingGRNs();
        return { success: true, data, message: 'Pending GRNs retrieved' };
    }
    async findAllInspections(query) {
        return this.qualityService.findAllInspections(query);
    }
    async passInspection(id) {
        const data = await this.qualityService.passInspection(id);
        return { success: true, data, message: 'Inspection passed — coffee approved' };
    }
    async rejectInspection(id, notes) {
        const data = await this.qualityService.rejectInspection(id, notes);
        return { success: true, data, message: 'Inspection rejected — coffee failed QC' };
    }
    async partialAcceptInspection(id, acceptedQuantityKg, notes) {
        const data = await this.qualityService.partialAcceptInspection(id, acceptedQuantityKg, notes);
        return { success: true, data, message: 'Partial acceptance recorded' };
    }
    async createCupping(dto, req) {
        const data = await this.qualityService.createCupping(dto, req.user.id);
        return { success: true, data, message: 'Cupping session created' };
    }
    async findAllCuppings(query) {
        return this.qualityService.findAllCuppings(query);
    }
    async submitCuppingScore(id, dto) {
        const data = await this.qualityService.submitCuppingScore(id, dto);
        return { success: true, data, message: 'Cupping score submitted' };
    }
    async finalizeCupping(id) {
        const data = await this.qualityService.finalizeCupping(id);
        return { success: true, data, message: 'Cupping session finalized' };
    }
};
exports.QualityController = QualityController;
__decorate([
    (0, common_1.Post)('inspections'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'Create a new quality inspection' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_inspection_dto_1.CreateInspectionDto, Object]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "createInspection", null);
__decorate([
    (0, common_1.Get)('dashboard'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'Get QC dashboard statistics' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "getDashboard", null);
__decorate([
    (0, common_1.Get)('my-inspections'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'Get logged-in inspector\'s inspection history' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "getMyInspections", null);
__decorate([
    (0, common_1.Get)('pending-grns'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'Get receiving records awaiting quality inspection' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "getPendingGRNs", null);
__decorate([
    (0, common_1.Get)('inspections'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List all quality inspections' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "findAllInspections", null);
__decorate([
    (0, common_1.Put)('inspections/:id/pass'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Pass an inspection (approve full quantity)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "passInspection", null);
__decorate([
    (0, common_1.Put)('inspections/:id/reject'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Reject an inspection (reject full quantity)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('notes')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "rejectInspection", null);
__decorate([
    (0, common_1.Put)('inspections/:id/partial-accept'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Partially accept an inspection (split quantity)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('acceptedQuantityKg')),
    __param(2, (0, common_1.Body)('notes')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, String]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "partialAcceptInspection", null);
__decorate([
    (0, common_1.Post)('cupping'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, swagger_1.ApiOperation)({ summary: 'Create a cupping session' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_cupping_dto_1.CreateCuppingDto, Object]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "createCupping", null);
__decorate([
    (0, common_1.Get)('cupping'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List all cupping sessions' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "findAllCuppings", null);
__decorate([
    (0, common_1.Put)('cupping/:id/score'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Submit cupping scores' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, submit_cupping_score_dto_1.SubmitCuppingScoreDto]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "submitCuppingScore", null);
__decorate([
    (0, common_1.Put)('cupping/:id/finalize'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.QUALITY_INSPECTOR),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Finalize cupping session and calculate final score' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], QualityController.prototype, "finalizeCupping", null);
exports.QualityController = QualityController = __decorate([
    (0, swagger_1.ApiTags)('Quality'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'quality', version: '1' }),
    __metadata("design:paramtypes", [quality_service_1.QualityService])
], QualityController);
//# sourceMappingURL=quality.controller.js.map