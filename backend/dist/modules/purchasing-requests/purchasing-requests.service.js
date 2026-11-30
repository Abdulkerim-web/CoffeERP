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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PurchasingRequestsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
let PurchasingRequestsService = class PurchasingRequestsService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async createRequest(managerId, data) {
        if (data.expectedDeliveryDate) {
            const deliveryDate = new Date(data.expectedDeliveryDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (deliveryDate < today) {
                throw new common_1.BadRequestException('Invalid delivery date. The delivery date cannot be earlier than today. Please select today or a future date.');
            }
        }
        const count = await this.prisma.purchaseRequest.count();
        const requestNo = `PR-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
        const createdRequest = await this.prisma.purchaseRequest.create({
            data: {
                requestNo,
                supplierId: data.supplierId,
                originId: data.originId,
                quantityKg: data.quantityKg,
                estimatedPricePerKg: data.estimatedPricePerKg,
                totalEstimated: data.quantityKg * data.estimatedPricePerKg,
                currency: data.currency || 'ETB',
                notes: data.notes,
                requestedById: managerId,
                responseDeadline: data.responseDeadline,
                qualityRequirements: data.qualityRequirements,
                expectedDeliveryDate: data.expectedDeliveryDate ? new Date(data.expectedDeliveryDate) : null,
                deliveryLocation: data.deliveryLocation,
                paymentTerms: data.paymentTerms,
                supplierStatus: 'PENDING',
            },
        });
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: createdRequest.id },
            include: {
                suppliers: true,
                coffee_origins: true,
                users_purchase_requests_requestedByIdTousers: {
                    select: { id: true, name: true, email: true },
                },
            },
        });
        if (!request) {
            throw new common_1.NotFoundException('Failed to retrieve created purchase request');
        }
        if (request.suppliers.userId) {
            await this.notificationsService.create({
                userId: request.suppliers.userId,
                type: 'PURCHASE_REQUEST',
                title: 'New Purchase Request',
                message: `You have a new purchase request ${requestNo} for ${data.quantityKg} kg of ${request.coffee_origins?.name || 'coffee'}`,
                entityType: 'PURCHASE_REQUEST',
                entityId: request.id,
            });
        }
        return request;
    }
    async getRequestsForManager(filters) {
        const where = {};
        if (filters?.supplierId) {
            where.supplierId = filters.supplierId;
        }
        if (filters?.status) {
            where.status = filters.status;
        }
        if (filters?.supplierStatus) {
            where.supplierStatus = filters.supplierStatus;
        }
        return this.prisma.purchaseRequest.findMany({
            where,
            include: {
                suppliers: true,
                coffee_origins: true,
                users_purchase_requests_requestedByIdTousers: {
                    select: { name: true, employeeId: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    async getRequestDetails(requestId) {
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
            include: {
                suppliers: true,
                coffee_origins: true,
                users_purchase_requests_requestedByIdTousers: {
                    select: { name: true, employeeId: true },
                },
                purchase_orders: true,
            },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        return request;
    }
    async getRequestsForSupplier(userId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        return this.prisma.purchaseRequest.findMany({
            where: { supplierId: supplier.id },
            include: {
                coffee_origins: true,
                users_purchase_requests_requestedByIdTousers: {
                    select: { name: true, employeeId: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    async getRequestForSupplier(userId, requestId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
            include: {
                coffee_origins: true,
                suppliers: true,
            },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.supplierId !== supplier.id) {
            throw new common_1.ForbiddenException('Access denied to this request');
        }
        return request;
    }
    async acceptRequest(userId, requestId, notes) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
            include: { suppliers: true, coffee_origins: true },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.supplierId !== supplier.id) {
            throw new common_1.ForbiddenException('Access denied');
        }
        if (request.supplierStatus !== 'PENDING') {
            throw new common_1.BadRequestException('Request already responded to');
        }
        const updatedRequest = await this.prisma.purchaseRequest.update({
            where: { id: requestId },
            data: {
                supplierStatus: 'ACCEPTED',
                supplierResponseAt: new Date(),
                supplierResponseNotes: notes,
            },
            include: {
                suppliers: true,
                coffee_origins: true,
            },
        });
        await this.notificationsService.create({
            userId: request.requestedById,
            type: 'SUPPLIER_RESPONSE',
            title: 'Supplier Accepted Request',
            message: `${request.suppliers.name} accepted purchase request ${request.requestNo}. You can now approve and create a PO.`,
            entityType: 'PURCHASE_REQUEST',
            entityId: request.id,
        });
        return updatedRequest;
    }
    async rejectRequest(userId, requestId, reason) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
            include: { suppliers: true },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.supplierId !== supplier.id) {
            throw new common_1.ForbiddenException('Access denied');
        }
        if (request.supplierStatus !== 'PENDING') {
            throw new common_1.BadRequestException('Request already responded to');
        }
        const updatedRequest = await this.prisma.purchaseRequest.update({
            where: { id: requestId },
            data: {
                supplierStatus: 'REJECTED',
                supplierResponseAt: new Date(),
                supplierResponseNotes: reason,
            },
            include: {
                suppliers: true,
                coffee_origins: true,
            },
        });
        await this.notificationsService.create({
            userId: request.requestedById,
            type: 'SUPPLIER_RESPONSE',
            title: 'Supplier Rejected Request',
            message: `${request.suppliers.name} rejected purchase request ${request.requestNo}. Reason: ${reason}`,
            entityType: 'PURCHASE_REQUEST',
            entityId: request.id,
        });
        return updatedRequest;
    }
    async counterpropose(userId, requestId, data) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
            include: { suppliers: true },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.supplierId !== supplier.id) {
            throw new common_1.ForbiddenException('Access denied');
        }
        if (request.supplierStatus !== 'PENDING') {
            throw new common_1.BadRequestException('Request already responded to');
        }
        const updatedRequest = await this.prisma.purchaseRequest.update({
            where: { id: requestId },
            data: {
                supplierStatus: 'COUNTERPROPOSED',
                supplierResponseAt: new Date(),
                supplierResponseNotes: data.notes,
                supplierProposedQuantityKg: data.proposedQuantityKg,
                supplierProposedPricePerKg: data.proposedPricePerKg,
                supplierProposedDeliveryDate: data.proposedDeliveryDate,
            },
            include: {
                suppliers: true,
                coffee_origins: true,
            },
        });
        await this.notificationsService.create({
            userId: request.requestedById,
            type: 'SUPPLIER_RESPONSE',
            title: 'Supplier Counterproposal',
            message: `${request.suppliers.name} submitted a counterproposal for ${request.requestNo}. Proposed: ${data.proposedQuantityKg} kg @ ETB ${data.proposedPricePerKg}/kg`,
            entityType: 'PURCHASE_REQUEST',
            entityId: request.id,
        });
        return updatedRequest;
    }
    async acceptCounterproposal(requestId, managerId, notes) {
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.supplierStatus !== 'COUNTERPROPOSED') {
            throw new common_1.BadRequestException('No counterproposal to accept');
        }
        return this.prisma.purchaseRequest.update({
            where: { id: requestId },
            data: {
                supplierStatus: 'ACCEPTED',
                managerResponseAt: new Date(),
                managerResponseNotes: notes,
                quantityKg: request.supplierProposedQuantityKg || request.quantityKg,
                estimatedPricePerKg: request.supplierProposedPricePerKg || request.estimatedPricePerKg,
                totalEstimated: (request.supplierProposedQuantityKg || request.quantityKg) *
                    (request.supplierProposedPricePerKg || request.estimatedPricePerKg),
            },
            include: {
                suppliers: true,
                coffee_origins: true,
            },
        });
    }
    async rejectCounterproposal(requestId, managerId, reason) {
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.supplierStatus !== 'COUNTERPROPOSED') {
            throw new common_1.BadRequestException('No counterproposal to reject');
        }
        return this.prisma.purchaseRequest.update({
            where: { id: requestId },
            data: {
                supplierStatus: 'COUNTER_REJECTED',
                managerResponseAt: new Date(),
                managerResponseNotes: reason,
            },
            include: {
                suppliers: true,
                coffee_origins: true,
            },
        });
    }
    async getRequestStatistics(supplierId) {
        const where = supplierId ? { supplierId } : {};
        const [total, pending, accepted, rejected, counterproposed] = await Promise.all([
            this.prisma.purchaseRequest.count({ where }),
            this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'PENDING' } }),
            this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'ACCEPTED' } }),
            this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'REJECTED' } }),
            this.prisma.purchaseRequest.count({ where: { ...where, supplierStatus: 'COUNTERPROPOSED' } }),
        ]);
        return {
            total,
            pending,
            accepted,
            rejected,
            counterproposed,
        };
    }
    async managerApproveRequest(requestId, managerId) {
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
            include: { suppliers: true },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.status !== 'PENDING') {
            throw new common_1.BadRequestException('Only pending requests can be approved');
        }
        if (!request.supplierStatus || request.supplierStatus === 'PENDING') {
            throw new common_1.BadRequestException('Cannot approve: Supplier has not responded yet. Wait for supplier to accept the request.');
        }
        if (request.supplierStatus === 'REJECTED') {
            throw new common_1.BadRequestException('Cannot approve: Supplier has rejected this request.');
        }
        if (request.supplierStatus === 'COUNTERPROPOSED') {
            throw new common_1.BadRequestException('Cannot approve: Supplier has submitted a counterproposal. Please review and accept/reject the counterproposal first.');
        }
        if (request.supplierStatus === 'COUNTER_REJECTED') {
            throw new common_1.BadRequestException('Cannot approve: The counterproposal was rejected. Request cannot proceed.');
        }
        if (request.supplierStatus !== 'ACCEPTED') {
            throw new common_1.BadRequestException('Cannot approve: Supplier must explicitly accept the final terms before manager approval.');
        }
        const updatedRequest = await this.prisma.purchaseRequest.update({
            where: { id: requestId },
            data: {
                status: 'APPROVED',
                approvedById: managerId,
                approvedAt: new Date(),
            },
            include: {
                suppliers: true,
                coffee_origins: true,
            },
        });
        if (request.suppliers.userId) {
            await this.notificationsService.create({
                userId: request.suppliers.userId,
                type: 'REQUEST_APPROVED',
                title: 'Purchase Request Approved',
                message: `Purchase request ${request.requestNo} has been approved. Purchase Order will be created shortly.`,
                entityType: 'PURCHASE_REQUEST',
                entityId: request.id,
            });
        }
        return updatedRequest;
    }
    async managerRejectRequest(requestId, managerId, reason) {
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.status !== 'PENDING') {
            throw new common_1.BadRequestException('Only pending requests can be rejected');
        }
        return this.prisma.purchaseRequest.update({
            where: { id: requestId },
            data: {
                status: 'REJECTED',
                approvedById: managerId,
                approvedAt: new Date(),
                rejectionReason: reason,
            },
            include: {
                suppliers: true,
                coffee_origins: true,
            },
        });
    }
    async createPurchaseOrder(requestId) {
        const request = await this.prisma.purchaseRequest.findUnique({
            where: { id: requestId },
            include: { purchase_orders: true, suppliers: true },
        });
        if (!request) {
            throw new common_1.NotFoundException('Purchase request not found');
        }
        if (request.status !== 'APPROVED') {
            throw new common_1.BadRequestException('Request must be approved first');
        }
        if (request.supplierStatus !== 'ACCEPTED') {
            throw new common_1.BadRequestException('Cannot create Purchase Order: Supplier must accept the request before PO creation');
        }
        if (request.purchase_orders) {
            throw new common_1.BadRequestException('Purchase order already exists for this request');
        }
        const count = await this.prisma.purchaseOrder.count();
        const orderNo = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
        const finalQuantityKg = request.quantityKg;
        const finalPricePerKg = request.estimatedPricePerKg;
        const finalTotalAmount = finalQuantityKg * finalPricePerKg;
        const purchaseOrder = await this.prisma.purchaseOrder.create({
            data: {
                orderNo,
                supplierId: request.supplierId,
                purchaseRequestId: request.id,
                quantityKg: finalQuantityKg,
                agreedPricePerKg: finalPricePerKg,
                totalAmount: finalTotalAmount,
                currency: request.currency,
                deliveryDate: request.expectedDeliveryDate,
                status: 'SENT',
                sentAt: new Date(),
                notes: `Generated from purchase request ${request.requestNo}. Quality: ${request.qualityRequirements || 'Standard'}. Delivery: ${request.deliveryLocation || 'TBD'}. Payment: ${request.paymentTerms || 'Standard terms'}.`,
            },
            include: {
                suppliers: true,
                purchase_requests: {
                    include: {
                        coffee_origins: true,
                    },
                },
            },
        });
        await this.notificationsService.notifyPurchaseOrderCreated(purchaseOrder);
        return purchaseOrder;
    }
};
exports.PurchasingRequestsService = PurchasingRequestsService;
exports.PurchasingRequestsService = PurchasingRequestsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], PurchasingRequestsService);
//# sourceMappingURL=purchasing-requests.service.js.map