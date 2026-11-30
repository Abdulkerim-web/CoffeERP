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
exports.GreenHandoverController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const green_handover_dto_1 = require("./dto/green-handover.dto");
const green_handover_service_1 = require("./green-handover.service");
let GreenHandoverController = class GreenHandoverController {
    constructor(svc) {
        this.svc = svc;
    }
    async getDemandQueue() {
        return {
            success: true,
            data: await this.svc.getApprovedDemandQueue(),
            message: 'Approved production demand queue retrieved',
        };
    }
    async getReserveOverview() {
        return {
            success: true,
            data: await this.svc.getReserveOverview(),
            message: 'Preferred origin reserve overview retrieved',
        };
    }
    async getReservePreview(originId, roastLevel) {
        return {
            success: true,
            data: await this.svc.previewStandaloneReserveReplenishment(originId, roastLevel || client_1.RoastLevel.MEDIUM),
            message: 'Standalone reserve replenishment preview calculated',
        };
    }
    async getRoasterQueue() {
        return {
            success: true,
            data: await this.svc.getRoasterVerificationQueue(),
            message: 'Roaster green handover verification queue retrieved',
        };
    }
    async getReturnedQueue() {
        return {
            success: true,
            data: await this.svc.getReturnedForCorrectionQueue(),
            message: 'Returned-for-correction handovers retrieved',
        };
    }
    async findAll(status, orderId) {
        return {
            success: true,
            data: await this.svc.findAll({ status, orderId }),
            message: 'Green coffee handovers retrieved',
        };
    }
    async findOne(id) {
        return {
            success: true,
            data: await this.svc.findOne(id),
            message: 'Green coffee handover retrieved',
        };
    }
    async dispatch(dto, storekeeperId) {
        return {
            success: true,
            data: await this.svc.dispatchHandover(storekeeperId, dto),
            message: 'Green coffee weighed, reserved, and dispatched to Head Roaster',
        };
    }
    async dispatchReserveReplenishment(dto, storekeeperId) {
        return {
            success: true,
            data: await this.svc.dispatchStandaloneReserveReplenishment(storekeeperId, dto),
            message: 'Standalone reserve replenishment weighed, allocated, and dispatched to Head Roaster',
        };
    }
    async reportShortage(dto, userId) {
        return {
            success: true,
            data: await this.svc.reportShortage(userId, dto),
            message: 'Green coffee shortage alert sent',
        };
    }
    async verify(id, dto, roasterId) {
        const result = await this.svc.verifyHandover(id, roasterId, dto);
        return {
            success: true,
            data: result,
            message: result.matched
                ? 'Green coffee receipt verified. Roasting job is now unlocked.'
                : 'Weight discrepancy recorded. Roasting remains blocked until Manager resolution.',
        };
    }
    async returnForCorrection(id, dto, roasterId) {
        return {
            success: true,
            data: await this.svc.returnForCorrection(id, roasterId, dto),
            message: 'Handover returned to Storekeeper for correction',
        };
    }
    async resubmit(id, dto, storekeeperId) {
        return {
            success: true,
            data: await this.svc.resubmitCorrectedHandover(id, storekeeperId, dto),
            message: 'Corrected handover resubmitted to Head Roaster for verification',
        };
    }
    async resolveDiscrepancy(id, dto, managerId) {
        return {
            success: true,
            data: await this.svc.resolveDiscrepancy(id, managerId, dto),
            message: 'Green handover discrepancy resolved',
        };
    }
    async cancel(id, reason, userId) {
        return {
            success: true,
            data: await this.svc.cancelHandover(id, userId, reason),
            message: 'Green handover cancelled and reserved green coffee restored',
        };
    }
};
exports.GreenHandoverController = GreenHandoverController;
__decorate([
    (0, common_1.Get)('demand'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only workspace: approved customer orders & reserve deficits requiring green coffee preparation with yield & 20kg finished reserve calculation' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "getDemandQueue", null);
__decorate([
    (0, common_1.Get)('reserve-overview'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Read-only overview of 20 kg finished roasted reserve targets, eligible stock, deficits, and replenishment status for preferred origins' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "getReserveOverview", null);
__decorate([
    openapi.ApiQuery({ name: "roastLevel", required: false }),
    (0, common_1.Get)('reserve-preview'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only: authoritative calculation preview for standalone reserve replenishment' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('originId')),
    __param(1, (0, common_1.Query)('roastLevel')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "getReservePreview", null);
__decorate([
    (0, common_1.Get)('roaster-queue'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Head Roaster workspace: green coffee handovers awaiting physical receipt & weighing' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "getRoasterQueue", null);
__decorate([
    (0, common_1.Get)('returned'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only: green coffee handovers returned by Head Roaster for correction & resubmission' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "getReturnedQueue", null);
__decorate([
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "orderId", required: false }),
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List green coffee handovers' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('status')),
    __param(1, (0, common_1.Query)('orderId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get green coffee handover details' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)('dispatch'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only: allocate green lots, record prepared weight, and send handover to Head Roaster' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [green_handover_dto_1.DispatchGreenHandoverDto, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "dispatch", null);
__decorate([
    (0, common_1.Post)('reserve-replenish'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only: initiate and dispatch a standalone reserve replenishment handover for a preferred origin' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [green_handover_dto_1.DispatchReserveReplenishmentDto, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "dispatchReserveReplenishment", null);
__decorate([
    (0, common_1.Post)('report-shortage'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only: notify Managers & Inventory Manager when green stock blocks preparation' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [green_handover_dto_1.ReportGreenShortageDto, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "reportShortage", null);
__decorate([
    (0, common_1.Post)(':id/verify'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Head Roaster: independently weigh received green coffee and either verify receipt or raise discrepancy' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, green_handover_dto_1.VerifyGreenHandoverDto, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "verify", null);
__decorate([
    (0, common_1.Post)(':id/return-for-correction'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER),
    (0, swagger_1.ApiOperation)({ summary: 'Head Roaster-only: return a dispatched handover to Storekeeper for correction with a required reason' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, green_handover_dto_1.ReturnHandoverForCorrectionDto, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "returnForCorrection", null);
__decorate([
    (0, common_1.Put)(':id/resubmit'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only: edit a returned handover, adjust quantities/lots, and resubmit to Head Roaster' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, green_handover_dto_1.ResubmitHandoverDto, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "resubmit", null);
__decorate([
    (0, common_1.Post)(':id/resolve-discrepancy'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Manager: resolve green coffee handover weight discrepancy' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, green_handover_dto_1.ResolveGreenDiscrepancyDto, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "resolveDiscrepancy", null);
__decorate([
    (0, common_1.Put)(':id/cancel'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper-only: cancel an unverified green coffee handover and release reserved green lots' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('reason')),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], GreenHandoverController.prototype, "cancel", null);
exports.GreenHandoverController = GreenHandoverController = __decorate([
    (0, swagger_1.ApiTags)('Green Handovers'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'green-handovers', version: '1' }),
    __metadata("design:paramtypes", [green_handover_service_1.GreenHandoverService])
], GreenHandoverController);
//# sourceMappingURL=green-handover.controller.js.map