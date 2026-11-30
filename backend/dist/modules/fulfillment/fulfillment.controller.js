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
exports.FulfillmentController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const path_1 = require("path");
const fs = require("fs");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const skip_customer_block_decorator_1 = require("../../common/decorators/skip-customer-block.decorator");
const fulfillment_service_1 = require("./fulfillment.service");
const fulfillmentUploadDir = (0, path_1.join)(process.cwd(), 'uploads', 'fulfillment');
function createStorage() {
    return (0, multer_1.diskStorage)({
        destination: (_req, _file, cb) => {
            if (!fs.existsSync(fulfillmentUploadDir)) {
                fs.mkdirSync(fulfillmentUploadDir, { recursive: true });
            }
            cb(null, fulfillmentUploadDir);
        },
        filename: (_req, file, cb) => {
            const safeExt = (0, path_1.extname)(file.originalname || '').toLowerCase() || '.bin';
            cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
        },
    });
}
function fileFilter(_req, file, cb) {
    const allowed = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
    ];
    if (allowed.includes(file.mimetype))
        cb(null, true);
    else
        cb(new common_1.BadRequestException('Only PNG, JPG, WEBP, or PDF files are allowed.'), false);
}
let FulfillmentController = class FulfillmentController {
    constructor(svc) {
        this.svc = svc;
    }
    async getQueue(status, pathType, search) {
        const data = await this.svc.getFulfillmentQueue({ status, pathType, search });
        return { success: true, data, message: 'Fulfillment queue retrieved' };
    }
    async getEligibleLots(id) {
        const data = await this.svc.getEligibleLotsForFulfillment(id);
        return { success: true, data, message: 'Eligible lots retrieved' };
    }
    async getDriverDeliveries(driverId) {
        const data = await this.svc.getDriverDeliveries(driverId);
        return { success: true, data, message: 'Driver deliveries retrieved' };
    }
    async confirmHandover(deliveryId, driverId, body, file) {
        const photoUrl = file ? `/api/uploads/fulfillment/${file.filename}` : undefined;
        const data = await this.svc.confirmHandover(deliveryId, driverId, {
            receivedWeightKg: Number(body.receivedWeightKg),
            notes: body.notes,
        }, photoUrl);
        return { success: true, data, message: data.match ? 'Handover confirmed' : 'Handover discrepancy reported' };
    }
    async startDelivery(deliveryId, driverId) {
        const data = await this.svc.startDelivery(deliveryId, driverId);
        return { success: true, data, message: 'Delivery started (IN_TRANSIT)' };
    }
    async submitPod(deliveryId, driverId, body, file) {
        const podFileUrl = file ? `/api/uploads/fulfillment/${file.filename}` : undefined;
        const data = await this.svc.submitPod(deliveryId, driverId, {
            recipientName: body.recipientName,
            deliveredQtyKg: body.deliveredQtyKg ? Number(body.deliveredQtyKg) : undefined,
            signatureData: body.signatureData,
            notes: body.notes,
        }, podFileUrl);
        return { success: true, data, message: 'Proof of Delivery submitted. Awaiting customer acceptance.' };
    }
    async resolveDiscrepancy(discrepancyId, managerId, body) {
        const data = await this.svc.resolveDiscrepancy(discrepancyId, managerId, body);
        return { success: true, data, message: 'Discrepancy resolved' };
    }
    async customerAccept(orderId, customerUserId, body) {
        const data = await this.svc.customerAcceptDelivery(orderId, customerUserId, body);
        return { success: true, data, message: 'Delivery accepted' };
    }
    async customerReportProblem(orderId, customerUserId, body, file) {
        const photoUrl = file ? `/api/uploads/fulfillment/${file.filename}` : undefined;
        const data = await this.svc.customerReportProblem(orderId, customerUserId, body, photoUrl);
        return { success: true, data, message: 'Delivery problem reported' };
    }
    async customerSubmitPaymentReceipt(orderId, customerUserId, body, file) {
        if (!file) {
            throw new common_1.BadRequestException('Please upload a payment receipt image or PDF.');
        }
        const receiptUrl = `/api/uploads/fulfillment/${file.filename}`;
        const data = await this.svc.customerSubmitPaymentReceipt(orderId, customerUserId, {
            amount: Number(body.amount),
            paymentMethod: body.paymentMethod,
            paymentDate: body.paymentDate,
            bankReference: body.bankReference,
            notes: body.notes,
        }, receiptUrl, file.originalname);
        return { success: true, data, message: 'Payment receipt submitted for Manager review' };
    }
    async listPaymentSubmissions(status) {
        const data = await this.svc.listPaymentSubmissions(status);
        return { success: true, data, message: 'Payment submissions retrieved' };
    }
    async reviewPaymentSubmission(id, managerId, body) {
        const data = await this.svc.managerReviewPaymentSubmission(id, managerId, body);
        const msg = body.decision === 'APPROVE'
            ? 'Payment verified and posted to company account and Accounts Receivable'
            : `Payment submission ${body.decision.toLowerCase()}d`;
        return { success: true, data, message: msg };
    }
    async postPaymentSubmission(id, financeUserId, body) {
        const data = await this.svc.financePostPayment(id, financeUserId, body);
        return { success: true, data, message: 'Payment posted atomically to bank account and Accounts Receivable' };
    }
    async reconcilePaymentSubmission(id, actorId) {
        const data = await this.svc.reconcileStalePaymentSubmission(id, actorId);
        return { success: true, data, message: 'Stale payment submission reconciled safely without duplicating transactions' };
    }
    async findOne(id) {
        const data = await this.svc.getFulfillmentById(id);
        return { success: true, data, message: 'Fulfillment record retrieved' };
    }
    async submitPreparation(id, storekeeperId, body, files) {
        let lotAllocations = body.lotAllocations;
        if (typeof lotAllocations === 'string') {
            try {
                lotAllocations = JSON.parse(lotAllocations);
            }
            catch {
                throw new common_1.BadRequestException('Invalid lotAllocations JSON format.');
            }
        }
        const photoUrls = (files || []).map((f) => `/api/uploads/fulfillment/${f.filename}`);
        const data = await this.svc.submitPreparation(id, storekeeperId, {
            preparedQtyKg: Number(body.preparedQtyKg),
            grossWeightKg: body.grossWeightKg ? Number(body.grossWeightKg) : undefined,
            tareWeightKg: body.tareWeightKg ? Number(body.tareWeightKg) : undefined,
            netWeightKg: Number(body.netWeightKg),
            bagCount: Number(body.bagCount),
            bagDetails: body.bagDetails,
            lotAllocations,
            notes: body.notes,
        }, photoUrls);
        return { success: true, data, message: 'Preparation submitted for Manager review' };
    }
    async reviewPreparation(id, managerId, body) {
        const data = await this.svc.reviewPreparation(id, managerId, body);
        return { success: true, data, message: `Preparation ${body.decision.toLowerCase()}d` };
    }
    async assignDriver(id, managerId, body) {
        const data = await this.svc.assignDriver(id, managerId, body);
        return { success: true, data, message: 'Delivery Person assigned' };
    }
    async reassignDriver(id, managerId, body) {
        const data = await this.svc.reassignDriver(id, managerId, body);
        return { success: true, data, message: 'Delivery Person reassigned' };
    }
};
exports.FulfillmentController = FulfillmentController;
__decorate([
    openapi.ApiQuery({ name: "status", required: false }),
    openapi.ApiQuery({ name: "pathType", required: false }),
    openapi.ApiQuery({ name: "search", required: false }),
    (0, common_1.Get)('queue'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List order fulfillment tasks with status & path filters' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('status')),
    __param(1, (0, common_1.Query)('pathType')),
    __param(2, (0, common_1.Query)('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "getQueue", null);
__decorate([
    (0, common_1.Get)(':id/eligible-lots'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'List eligible inventory lots for a fulfillment task' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "getEligibleLots", null);
__decorate([
    (0, common_1.Get)('driver/my-deliveries'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.DELIVERY_DRIVER),
    (0, swagger_1.ApiOperation)({ summary: 'List deliveries assigned to the authenticated Delivery Person' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "getDriverDeliveries", null);
__decorate([
    (0, common_1.Post)('driver/:deliveryId/handover'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.DELIVERY_DRIVER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('photo', {
        storage: createStorage(),
        fileFilter,
        limits: { fileSize: 5 * 1024 * 1024 },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Confirm physical custody handover or report weight discrepancy' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('deliveryId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "confirmHandover", null);
__decorate([
    (0, common_1.Post)('driver/:deliveryId/start'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.DELIVERY_DRIVER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Start delivery journey (requires confirmed/resolved handover)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('deliveryId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "startDelivery", null);
__decorate([
    (0, common_1.Post)('driver/:deliveryId/pod'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.DELIVERY_DRIVER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('podDocument', {
        storage: createStorage(),
        fileFilter,
        limits: { fileSize: 8 * 1024 * 1024 },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Submit Proof of Delivery (receiver name, signature and/or signed document/photo)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('deliveryId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "submitPod", null);
__decorate([
    (0, common_1.Post)('discrepancies/:discrepancyId/resolve'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Resolve a handover weight discrepancy with full audit trail' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('discrepancyId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "resolveDiscrepancy", null);
__decorate([
    (0, common_1.Post)('customer/orders/:orderId/accept'),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.CUSTOMER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Customer accepts delivered coffee after reviewing POD' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('orderId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "customerAccept", null);
__decorate([
    (0, common_1.Post)('customer/orders/:orderId/report-problem'),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.CUSTOMER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('photo', {
        storage: createStorage(),
        fileFilter,
        limits: { fileSize: 5 * 1024 * 1024 },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Customer reports a delivery problem' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('orderId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "customerReportProblem", null);
__decorate([
    (0, common_1.Post)('customer/orders/:orderId/payment-receipt'),
    (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.CUSTOMER),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('receipt', {
        storage: createStorage(),
        fileFilter,
        limits: { fileSize: 8 * 1024 * 1024 },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Customer submits payment receipt evidence for Manager verification (no balance change yet)' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, common_1.Param)('orderId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "customerSubmitPaymentReceipt", null);
__decorate([
    openapi.ApiQuery({ name: "status", required: false }),
    (0, common_1.Get)('payment-submissions'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, swagger_1.ApiOperation)({ summary: 'List customer payment submissions for Manager review or Finance posting' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "listPaymentSubmissions", null);
__decorate([
    (0, common_1.Post)('payment-submissions/:id/review'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Manager verifies & approves (automatically posting financial transaction), rejects, or returns customer payment' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "reviewPaymentSubmission", null);
__decorate([
    (0, common_1.Post)('payment-submissions/:id/post'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Finance atomically posts an approved payment submission to bank account and AR' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "postPaymentSubmission", null);
__decorate([
    (0, common_1.Post)('payment-submissions/:id/reconcile'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Safely reconcile a stale payment submission whose invoice is already settled in full' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "reconcilePaymentSubmission", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER, client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER, client_1.UserRole.INVENTORY_MANAGER),
    (0, swagger_1.ApiOperation)({ summary: 'Get full fulfillment record with revisions, delivery, and discrepancies' }),
    openapi.ApiResponse({ status: 200 }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(':id/submit-preparation'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.STORE_KEEPER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('photos', 5, {
        storage: createStorage(),
        fileFilter,
        limits: { fileSize: 5 * 1024 * 1024 },
    })),
    (0, swagger_1.ApiOperation)({ summary: 'Storekeeper submits weighed coffee preparation & lot allocation for Manager review' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.UploadedFiles)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Array]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "submitPreparation", null);
__decorate([
    (0, common_1.Post)(':id/review'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Manager approves, returns for correction, or rejects Storekeeper preparation' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "reviewPreparation", null);
__decorate([
    (0, common_1.Post)(':id/assign-driver'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Manager assigns an eligible Delivery Person to an approved fulfillment' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "assignDriver", null);
__decorate([
    (0, common_1.Post)(':id/reassign-driver'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Manager reassigns Delivery Person on an un-dispatched delivery' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], FulfillmentController.prototype, "reassignDriver", null);
exports.FulfillmentController = FulfillmentController = __decorate([
    (0, swagger_1.ApiTags)('Order Fulfillment & Delivery Lifecycle'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.Controller)({ path: 'fulfillment', version: '1' }),
    __metadata("design:paramtypes", [fulfillment_service_1.FulfillmentService])
], FulfillmentController);
//# sourceMappingURL=fulfillment.controller.js.map