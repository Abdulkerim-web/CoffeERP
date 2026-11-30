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
exports.GrindingController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const grinding_service_1 = require("./grinding.service");
const create_grinding_job_dto_1 = require("./dto/create-grinding-job.dto");
const start_grinding_job_dto_1 = require("./dto/start-grinding-job.dto");
const complete_grinding_job_dto_1 = require("./dto/complete-grinding-job.dto");
let GrindingController = class GrindingController {
    constructor(svc) {
        this.svc = svc;
    }
    async getStats() {
        const data = await this.svc.getStats();
        return { success: true, data, message: 'Grinding statistics retrieved' };
    }
    async getEligibleLots(originId, roastLevel) {
        const data = await this.svc.getEligibleRoastedLots(originId, roastLevel);
        return { success: true, data, message: 'Eligible roasted coffee lots retrieved' };
    }
    async findAll(query) {
        return this.svc.findAll(query);
    }
    async findOne(id) {
        const data = await this.svc.findOne(id);
        return { success: true, data, message: 'Grinding job retrieved' };
    }
    async getTraceability(id) {
        const data = await this.svc.getTraceability(id);
        return { success: true, data, message: '5-tier traceability genealogy retrieved' };
    }
    async create(dto, userId) {
        const data = await this.svc.create(dto, userId);
        return { success: true, data, message: 'Grinding job scheduled and roasted inventory reserved successfully' };
    }
    async startJob(id, dto, userId) {
        const data = await this.svc.startJob(id, dto, userId);
        return { success: true, data, message: 'Grinding job started' };
    }
    async completeJob(id, dto) {
        const data = await this.svc.completeJob(id, dto);
        return { success: true, data, message: 'Grinding job completed and ground coffee registered in inventory' };
    }
    async cancelJob(id) {
        const data = await this.svc.cancelJob(id);
        return { success: true, data, message: 'Grinding job cancelled and reserved stock released' };
    }
};
exports.GrindingController = GrindingController;
__decorate([
    (0, common_1.Get)('stats'),
    (0, swagger_1.ApiOperation)({ summary: 'Get overall grinding production, yield and loss statistics' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "getStats", null);
__decorate([
    openapi.ApiQuery({ name: "originId", required: false }),
    openapi.ApiQuery({ name: "roastLevel", required: false }),
    (0, common_1.Get)('eligible-lots'),
    (0, swagger_1.ApiOperation)({ summary: 'Get eligible active roasted coffee lots for grinding (strictly filtered by origin and roast level)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('originId')),
    __param(1, (0, common_1.Query)('roastLevel')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "getEligibleLots", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'List grinding jobs with optional filters' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get grinding job detail with source lots and output ground lot' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':id/traceability'),
    (0, swagger_1.ApiOperation)({ summary: 'Get complete 5-tier traceability genealogy for a grinding job' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "getTraceability", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: 'Create and schedule a grinding job with atomic stock reservation across source roasted lots' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_grinding_job_dto_1.CreateGrindingJobDto, String]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "create", null);
__decorate([
    (0, common_1.Post)(':id/start'),
    (0, swagger_1.ApiOperation)({ summary: 'Start a grinding job (transition to IN_PROGRESS)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, start_grinding_job_dto_1.StartGrindingJobDto, String]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "startJob", null);
__decorate([
    (0, common_1.Put)(':id/complete'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Complete grinding job: record physical output, compute yield/loss, deduct roasted stock, and create ground coffee lot' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, complete_grinding_job_dto_1.CompleteGrindingJobDto]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "completeJob", null);
__decorate([
    (0, common_1.Post)(':id/cancel'),
    (0, swagger_1.ApiOperation)({ summary: 'Cancel grinding job and release reserved roasted coffee stock' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], GrindingController.prototype, "cancelJob", null);
exports.GrindingController = GrindingController = __decorate([
    (0, swagger_1.ApiTags)('Grinding'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, common_1.Controller)({ path: 'grinding', version: '1' }),
    __metadata("design:paramtypes", [grinding_service_1.GrindingService])
], GrindingController);
//# sourceMappingURL=grinding.controller.js.map