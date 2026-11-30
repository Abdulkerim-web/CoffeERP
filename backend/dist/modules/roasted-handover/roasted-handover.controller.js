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
exports.RoastedHandoverController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roasted_handover_service_1 = require("./roasted-handover.service");
let RoastedHandoverController = class RoastedHandoverController {
    constructor(svc) {
        this.svc = svc;
    }
    async roasterQueue() {
        const data = await this.svc.getRoasterQueue();
        return { success: true, data };
    }
    async storekeeperQueue() {
        const data = await this.svc.getStorekeeperQueue();
        return { success: true, data };
    }
    async findOne(id) {
        const data = await this.svc.findOne(id);
        return { success: true, data };
    }
    async send(roasterId, body) {
        return this.svc.sendToStorekeeper(roasterId, body);
    }
    async accept(id, storekeeperId, body) {
        return this.svc.acceptReceipt(id, storekeeperId, body);
    }
    async returnForReview(id, storekeeperId, body) {
        return this.svc.returnForReview(id, storekeeperId, body);
    }
    async resubmit(id, roasterId, body) {
        return this.svc.resubmit(id, roasterId, body);
    }
};
exports.RoastedHandoverController = RoastedHandoverController;
__decorate([
    (0, common_1.Get)('roaster-queue'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get completed roasting batches ready to send and returned roasted handovers' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], RoastedHandoverController.prototype, "roasterQueue", null);
__decorate([
    (0, common_1.Get)('storekeeper-queue'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get roasted coffee transfers pending Storekeeper receipt, returned, or accepted' }),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], RoastedHandoverController.prototype, "storekeeperQueue", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.HEAD_ROASTER, client_1.UserRole.INVENTORY_MANAGER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get single roasted coffee handover details' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], RoastedHandoverController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Head Roaster sends weighed roasted coffee to Storekeeper' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], RoastedHandoverController.prototype, "send", null);
__decorate([
    (0, common_1.Post)(':id/accept'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper approves & accepts roasted coffee custody with independent weight' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], RoastedHandoverController.prototype, "accept", null);
__decorate([
    (0, common_1.Post)(':id/return'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper returns roasted coffee transfer to Head Roaster for review' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], RoastedHandoverController.prototype, "returnForReview", null);
__decorate([
    (0, common_1.Post)(':id/resubmit'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.HEAD_ROASTER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Head Roaster corrects and resubmits returned roasted coffee handover' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], RoastedHandoverController.prototype, "resubmit", null);
exports.RoastedHandoverController = RoastedHandoverController = __decorate([
    (0, swagger_1.ApiTags)('Roasted Coffee Handover & Custody'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'roasted-handover', version: '1' }),
    __metadata("design:paramtypes", [roasted_handover_service_1.RoastedHandoverService])
], RoastedHandoverController);
//# sourceMappingURL=roasted-handover.controller.js.map