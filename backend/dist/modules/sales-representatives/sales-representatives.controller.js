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
exports.SalesRepresentativesController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const path = require("path");
const crypto = require("crypto");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const skip_customer_block_decorator_1 = require("../../common/decorators/skip-customer-block.decorator");
const sales_representatives_service_1 = require("./sales-representatives.service");
const sales_representatives_dto_1 = require("./dto/sales-representatives.dto");
function createIdUploadMulterOptions() {
    return {
        storage: (0, multer_1.diskStorage)({
            destination: sales_representatives_service_1.SALES_REP_UPLOAD_DIR,
            filename: (_req, file, cb) => {
                const ext = path.extname(file.originalname).toLowerCase() || '.bin';
                cb(null, `rep-id-${Date.now()}-${crypto.randomUUID()}${ext}`);
            },
        }),
        limits: { fileSize: sales_representatives_service_1.MAX_ID_FILE_SIZE_BYTES },
        fileFilter: (_req, file, cb) => {
            if (!sales_representatives_service_1.ALLOWED_ID_MIMES.has(file.mimetype)) {
                return cb(new common_1.BadRequestException('Invalid file type. Only JPEG, PNG, WEBP, and PDF files are allowed.'), false);
            }
            cb(null, true);
        },
    };
}
let SalesRepresentativesController = class SalesRepresentativesController {
    constructor(salesRepsService) {
        this.salesRepsService = salesRepsService;
    }
    async verifyCode(repCode) {
        const data = await this.salesRepsService.verifyByCode(repCode);
        return {
            success: true,
            data,
            message: 'Sales representative verified.',
        };
    }
    async create(dto, userId, file) {
        const data = await this.salesRepsService.create(dto, userId, file);
        return {
            success: true,
            data,
            message: `Sales representative ${data.repCode} registered successfully.`,
        };
    }
    async findAll(page, limit, search, status, sortBy, order) {
        return this.salesRepsService.findAll({ page, limit, search, status, sortBy, order });
    }
    async findOne(id) {
        const data = await this.salesRepsService.findOne(id);
        return { success: true, data, message: 'Sales representative profile retrieved.' };
    }
    async update(id, dto, userId) {
        const data = await this.salesRepsService.update(id, dto, userId);
        return { success: true, data, message: 'Sales representative updated.' };
    }
    async updateStatus(id, dto, userId) {
        const data = await this.salesRepsService.updateStatus(id, dto.status, userId, dto.reason);
        return { success: true, data, message: `Sales representative status set to ${dto.status}.` };
    }
    async uploadIdDocument(id, file, userId) {
        if (!file) {
            throw new common_1.BadRequestException('Please select an identification document file to upload.');
        }
        const data = await this.salesRepsService.attachIdDocument(id, file, userId);
        return { success: true, data, message: 'Identification document uploaded.' };
    }
    async getIdDocument(id, download, res) {
        const doc = await this.salesRepsService.getIdDocumentFile(id);
        const disposition = download === 'true' ? 'attachment' : 'inline';
        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(doc.fileName)}"`);
        res.setHeader('Cache-Control', 'no-store');
        return res.sendFile(doc.fullPath);
    }
    async correctAttribution(customerId, dto, userId) {
        const data = await this.salesRepsService.correctCustomerAttribution(customerId, dto, userId);
        return { success: true, data, message: 'Customer attribution updated and audited.' };
    }
};
exports.SalesRepresentativesController = SalesRepresentativesController;
__decorate([
    (0, common_1.Get)('verify/:repCode'),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60000 } }),
    (0, swagger_1.ApiOperation)({ summary: 'Verify an active Sales Representative ID for customer registration (Public)' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('repCode')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "verifyCode", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('idDocument', createIdUploadMulterOptions())),
    (0, swagger_1.ApiConsumes)('multipart/form-data', 'application/json'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Register a new sales representative (auto-generates SR-XXX ID)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [sales_representatives_dto_1.CreateSalesRepDto, String, Object]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "create", null);
__decorate([
    openapi.ApiQuery({ name: "page", required: false }),
    openapi.ApiQuery({ name: "limit", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "sortBy", required: false }),
    openapi.ApiQuery({ name: "order", required: false }),
    (0, common_1.Get)(),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'List all sales representatives with performance & commission summaries' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('search')),
    __param(3, (0, common_1.Query)('status')),
    __param(4, (0, common_1.Query)('sortBy')),
    __param(5, (0, common_1.Query)('order')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Number, String, String, String, String]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'Get sales representative profile, metrics, and customer portfolio' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Update sales representative details' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, sales_representatives_dto_1.UpdateSalesRepDto, String]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)(':id/status'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Activate or deactivate a sales representative' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, sales_representatives_dto_1.UpdateSalesRepStatusDto, String]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "updateStatus", null);
__decorate([
    (0, common_1.Post)(':id/id-document'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', createIdUploadMulterOptions())),
    (0, swagger_1.ApiConsumes)('multipart/form-data'),
    (0, swagger_1.ApiOperation)({ summary: 'Upload or replace identification document for a sales representative' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.UploadedFile)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "uploadIdDocument", null);
__decorate([
    (0, common_1.Get)(':id/id-document'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Securely view or download sales representative identification document' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('download')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "getIdDocument", null);
__decorate([
    (0, common_1.Put)('customers/:customerId/attribution'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Documented manager-side correction of customer sales representative attribution' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('customerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, sales_representatives_dto_1.CorrectCustomerAttributionDto, String]),
    __metadata("design:returntype", Promise)
], SalesRepresentativesController.prototype, "correctAttribution", null);
exports.SalesRepresentativesController = SalesRepresentativesController = __decorate([
    (0, swagger_1.ApiTags)('Sales Representatives'),
    (0, common_1.Controller)({ path: 'sales-representatives', version: '1' }),
    __metadata("design:paramtypes", [sales_representatives_service_1.SalesRepresentativesService])
], SalesRepresentativesController);
//# sourceMappingURL=sales-representatives.controller.js.map