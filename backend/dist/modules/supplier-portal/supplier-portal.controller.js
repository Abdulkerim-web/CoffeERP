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
exports.SupplierPortalController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const supplier_portal_service_1 = require("./supplier-portal.service");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const skip_customer_block_decorator_1 = require("../../common/decorators/skip-customer-block.decorator");
let SupplierPortalController = class SupplierPortalController {
    constructor(supplierPortalService) {
        this.supplierPortalService = supplierPortalService;
    }
    async getDashboard(req) {
        return this.supplierPortalService.getSupplierDashboard(req.user.id);
    }
    async getProfile(req) {
        return this.supplierPortalService.getSupplierProfile(req.user.id);
    }
    async getPurchaseOrders(req) {
        return this.supplierPortalService.getPurchaseOrders(req.user.id);
    }
    async getPurchaseOrderDetails(req, id) {
        return this.supplierPortalService.getPurchaseOrderDetails(req.user.id, id);
    }
    async getDeliveries(req) {
        return this.supplierPortalService.getDeliveries(req.user.id);
    }
    async getQualityResults(req) {
        return this.supplierPortalService.getQualityResults(req.user.id);
    }
    async getPaymentInformation(req) {
        return this.supplierPortalService.getPaymentInformation(req.user.id);
    }
    async getPayments(req) {
        const data = await this.supplierPortalService.getSupplierPayments(req.user.id);
        return { success: true, data, message: 'Supplier payments retrieved.' };
    }
    async confirmPayment(req, paymentId, body) {
        const data = await this.supplierPortalService.confirmPaymentReceipt(req.user.id, paymentId, body?.notes);
        return { success: true, data, message: 'Payment receipt confirmed.' };
    }
    async disputePayment(req, paymentId, body) {
        const data = await this.supplierPortalService.disputePayment(req.user.id, paymentId, body?.reason);
        return { success: true, data, message: 'Payment discrepancy reported.' };
    }
};
exports.SupplierPortalController = SupplierPortalController;
__decorate([
    (0, common_1.Get)('dashboard'),
    (0, swagger_1.ApiOperation)({ summary: 'Get supplier dashboard data' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getDashboard", null);
__decorate([
    (0, common_1.Get)('profile'),
    (0, swagger_1.ApiOperation)({ summary: 'Get supplier profile' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getProfile", null);
__decorate([
    (0, common_1.Get)('purchase-orders'),
    (0, swagger_1.ApiOperation)({ summary: 'Get all purchase orders for supplier' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getPurchaseOrders", null);
__decorate([
    (0, common_1.Get)('purchase-orders/:id'),
    (0, swagger_1.ApiOperation)({ summary: 'Get purchase order details' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getPurchaseOrderDetails", null);
__decorate([
    (0, common_1.Get)('deliveries'),
    (0, swagger_1.ApiOperation)({ summary: 'Get all deliveries for supplier' }),
    openapi.ApiResponse({ status: 200, type: [Object] }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getDeliveries", null);
__decorate([
    (0, common_1.Get)('quality-results'),
    (0, swagger_1.ApiOperation)({ summary: 'Get quality inspection results' }),
    openapi.ApiResponse({ status: 200, type: [Object] }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getQualityResults", null);
__decorate([
    (0, common_1.Get)('payment-information'),
    (0, swagger_1.ApiOperation)({ summary: 'Get payment information' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getPaymentInformation", null);
__decorate([
    (0, common_1.Get)('payments'),
    (0, swagger_1.ApiOperation)({ summary: 'Get supplier payables and individual payment records for confirmation' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Request)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "getPayments", null);
__decorate([
    (0, common_1.Post)('payments/:paymentId/confirm'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Supplier confirms receipt of a recorded payment' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('paymentId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "confirmPayment", null);
__decorate([
    (0, common_1.Post)('payments/:paymentId/dispute'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Supplier reports a discrepancy on a recorded payment' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('paymentId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], SupplierPortalController.prototype, "disputePayment", null);
exports.SupplierPortalController = SupplierPortalController = __decorate([
    (0, swagger_1.ApiTags)('Supplier Portal'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)({ path: 'supplier-portal', version: '1' }),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('SUPPLIER'),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    __metadata("design:paramtypes", [supplier_portal_service_1.SupplierPortalService])
], SupplierPortalController);
//# sourceMappingURL=supplier-portal.controller.js.map