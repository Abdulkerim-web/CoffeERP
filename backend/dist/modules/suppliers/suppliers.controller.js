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
exports.SuppliersController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const suppliers_service_1 = require("./suppliers.service");
const supplier_evaluations_service_1 = require("./supplier-evaluations.service");
const create_supplier_dto_1 = require("./dto/create-supplier.dto");
const update_supplier_dto_1 = require("./dto/update-supplier.dto");
const create_supplier_with_account_dto_1 = require("./dto/create-supplier-with-account.dto");
const create_evaluation_dto_1 = require("./dto/create-evaluation.dto");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
let SuppliersController = class SuppliersController {
    constructor(suppliersService, evaluationsService) {
        this.suppliersService = suppliersService;
        this.evaluationsService = evaluationsService;
    }
    async create(dto) {
        const data = await this.suppliersService.create(dto);
        return { success: true, data, message: 'Supplier registered successfully' };
    }
    async createWithAccount(dto) {
        const result = await this.suppliersService.createWithAccount(dto);
        return { success: true, data: result, message: 'Supplier created with account successfully' };
    }
    async findAll(query) {
        return this.suppliersService.findAll(query);
    }
    async findOne(id) {
        const data = await this.suppliersService.findOne(id);
        return { success: true, data, message: 'Supplier retrieved' };
    }
    async getComprehensiveProfile(id) {
        const data = await this.suppliersService.getComprehensiveProfile(id);
        return { success: true, data, message: 'Comprehensive profile retrieved' };
    }
    async update(id, dto) {
        const data = await this.suppliersService.update(id, dto);
        return { success: true, data, message: 'Supplier updated' };
    }
    async deactivate(id) {
        await this.suppliersService.deactivate(id);
        return { success: true, data: null, message: 'Supplier deactivated' };
    }
    async getPerformance(id) {
        const data = await this.suppliersService.getPerformance(id);
        return { success: true, data, message: 'Performance data retrieved' };
    }
    async getDetailedPerformance(id) {
        const data = await this.suppliersService.getDetailedPerformance(id);
        return { success: true, data, message: 'Detailed performance retrieved' };
    }
    async compareSuppliers(body) {
        const data = await this.suppliersService.compareSuppliers(body.supplierIds);
        return { success: true, data, message: 'Supplier comparison completed' };
    }
    async createEvaluation(supplierId, dto, user) {
        dto.supplierId = supplierId;
        const data = await this.evaluationsService.createEvaluation(dto, user.id);
        return { success: true, data, message: 'Evaluation submitted successfully' };
    }
    async getEvaluations(supplierId) {
        const data = await this.evaluationsService.getSupplierEvaluations(supplierId);
        return { success: true, data, message: 'Evaluations retrieved' };
    }
    async getEvaluatableTransactions(supplierId) {
        const data = await this.evaluationsService.getEvaluatableTransactions(supplierId);
        return { success: true, data, message: 'Evaluatable transactions retrieved' };
    }
};
exports.SuppliersController = SuppliersController;
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Register a new supplier' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_supplier_dto_1.CreateSupplierDto]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "create", null);
__decorate([
    (0, common_1.Post)('with-account'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create supplier with login account' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_supplier_with_account_dto_1.CreateSupplierWithAccountDto]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "createWithAccount", null);
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'List all active suppliers' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationDto]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get supplier detail with recent orders' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':id/comprehensive'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get comprehensive supplier profile with all related data' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "getComprehensiveProfile", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Update supplier information' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_supplier_dto_1.UpdateSupplierDto]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "update", null);
__decorate([
    (0, common_1.Put)(':id/deactivate'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Deactivate supplier' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "deactivate", null);
__decorate([
    (0, common_1.Get)(':id/performance'),
    (0, swagger_1.ApiOperation)({ summary: 'Get supplier performance scorecard' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "getPerformance", null);
__decorate([
    (0, common_1.Get)(':id/performance/detailed'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get detailed supplier performance analysis' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "getDetailedPerformance", null);
__decorate([
    (0, common_1.Post)('compare'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Compare multiple suppliers' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "compareSuppliers", null);
__decorate([
    (0, common_1.Post)(':id/evaluations'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Create supplier evaluation for completed transaction' }),
    openapi.ApiResponse({ status: 201 }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, create_evaluation_dto_1.CreateEvaluationDto, Object]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "createEvaluation", null);
__decorate([
    (0, common_1.Get)(':id/evaluations'),
    (0, swagger_1.ApiOperation)({ summary: 'Get all evaluations for a supplier' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "getEvaluations", null);
__decorate([
    (0, common_1.Get)(':id/evaluations/evaluatable-transactions'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get transactions that can be evaluated' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], SuppliersController.prototype, "getEvaluatableTransactions", null);
exports.SuppliersController = SuppliersController = __decorate([
    (0, swagger_1.ApiTags)('Suppliers'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'suppliers', version: '1' }),
    __metadata("design:paramtypes", [suppliers_service_1.SuppliersService,
        supplier_evaluations_service_1.SupplierEvaluationsService])
], SuppliersController);
//# sourceMappingURL=suppliers.controller.js.map