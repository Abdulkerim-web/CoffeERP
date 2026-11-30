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
exports.ReceivingController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const receiving_service_1 = require("./receiving.service");
const create_receiving_dto_1 = require("./dto/create-receiving.dto");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
let ReceivingController = class ReceivingController {
    constructor(receivingService) {
        this.receivingService = receivingService;
    }
    async create(dto, req) {
        const data = await this.receivingService.create(dto, req.user?.id, req.user?.role);
        return { success: true, data, message: 'Delivery recorded in temporary holding' };
    }
    async findAll(query) {
        return this.receivingService.findAll(query);
    }
    async findOne(id) {
        const data = await this.receivingService.findOne(id);
        return { success: true, data, message: 'GRN retrieved' };
    }
    async checkQcStatus(id) {
        const data = await this.receivingService.checkQcStatus(id);
        return { success: true, data, message: 'QC status retrieved' };
    }
    async confirm(id, body, req) {
        const data = await this.receivingService.confirm(id, body.warehouseId, req.user?.id, req.user?.role, body.acceptedWeightKg);
        return { success: true, data, message: 'Accepted coffee posted to green inventory' };
    }
    async reject(id, reason, req) {
        const data = await this.receivingService.reject(id, reason, req.user?.id, req.user?.role);
        return { success: true, data, message: 'Rejected coffee recorded separately from usable inventory' };
    }
};
exports.ReceivingController = ReceivingController;
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, swagger_1.ApiOperation)({ summary: 'Record a physical delivery into temporary holding (Storekeeper only)' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_receiving_dto_1.CreateReceivingDto, Object]),
    __metadata("design:returntype", Promise)
], ReceivingController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.QUALITY_INSPECTOR, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List receiving records' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], ReceivingController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.QUALITY_INSPECTOR, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get GRN detail' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ReceivingController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':id/qc-status'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.QUALITY_INSPECTOR, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Check QC status for GRN' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ReceivingController.prototype, "checkQcStatus", null);
__decorate([
    (0, common_1.Put)(':id/confirm'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper confirms final acceptance and posts accepted quantity to inventory' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], ReceivingController.prototype, "confirm", null);
__decorate([
    (0, common_1.Put)(':id/reject'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper records rejected coffee as quarantined/returned after QC rejection' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('reason')),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], ReceivingController.prototype, "reject", null);
exports.ReceivingController = ReceivingController = __decorate([
    (0, swagger_1.ApiTags)('Receiving'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'receiving', version: '1' }),
    __metadata("design:paramtypes", [receiving_service_1.ReceivingService])
], ReceivingController);
//# sourceMappingURL=receiving.controller.js.map