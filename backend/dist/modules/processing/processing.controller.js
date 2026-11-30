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
exports.ProcessingController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const processing_service_1 = require("./processing.service");
let ProcessingController = class ProcessingController {
    constructor(svc) {
        this.svc = svc;
    }
    async findAll(q) { return this.svc.findAll(q); }
    async stats() { return { success: true, data: await this.svc.getStats(), message: 'Stats retrieved' }; }
    async create(body) { return { success: true, data: await this.svc.create(body), message: 'Batch created' }; }
    async complete(id, body) {
        return { success: true, data: await this.svc.complete(id, body), message: 'Batch completed' };
    }
    async updateStatus(id, body) {
        return { success: true, data: await this.svc.updateStatus(id, body.status, body.outputWeightKg), message: 'Updated' };
    }
};
exports.ProcessingController = ProcessingController;
__decorate([
    (0, common_1.Get)(),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], ProcessingController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('stats'),
    openapi.ApiResponse({ status: 200 }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ProcessingController.prototype, "stats", null);
__decorate([
    (0, common_1.Post)(),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ProcessingController.prototype, "create", null);
__decorate([
    (0, common_1.Put)(':id/complete'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ProcessingController.prototype, "complete", null);
__decorate([
    (0, common_1.Put)(':id/status'),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ProcessingController.prototype, "updateStatus", null);
exports.ProcessingController = ProcessingController = __decorate([
    (0, swagger_1.ApiTags)('Processing'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)({ path: 'processing', version: '1' }),
    __metadata("design:paramtypes", [processing_service_1.ProcessingService])
], ProcessingController);
//# sourceMappingURL=processing.controller.js.map