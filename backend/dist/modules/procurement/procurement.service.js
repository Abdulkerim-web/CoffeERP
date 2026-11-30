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
exports.ProcurementService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
let ProcurementService = class ProcurementService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async createRequest(dto, requestedById) {
        const count = await this.prisma.purchaseRequest.count();
        const requestNo = `PR-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
        const totalEstimated = dto.quantityKg * dto.estimatedPricePerKg;
        const created = await this.prisma.purchaseRequest.create({
            data: { requestNo, ...dto, totalEstimated, requestedById },
            include: { suppliers: true, coffee_origins: true, users_purchase_requests_requestedByIdTousers: { select: { name: true } } },
        });
        await this.notificationsService?.notifyManagersActionRequired({
            type: 'PURCHASE_REQUEST',
            title: `Purchase Request Created — ${created.requestNo}`,
            message: `${created.users_purchase_requests_requestedByIdTousers?.name || 'Staff'} created purchase request ${created.requestNo} (${dto.quantityKg} kg ${created.coffee_origins?.name || ''}).`,
            entityType: 'PURCHASE_REQUEST',
            entityId: created.id,
        });
        return created;
    }
    async findAllRequests(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.purchaseRequest.findMany({
                skip, take: limit,
                orderBy: { createdAt: 'desc' },
                include: { suppliers: { select: { name: true } }, coffee_origins: { select: { name: true } }, users_purchase_requests_requestedByIdTousers: { select: { name: true } } },
            }),
            this.prisma.purchaseRequest.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async approveRequest(id, approvedById) {
        const req = await this.prisma.purchaseRequest.findUnique({ where: { id } });
        if (!req)
            throw new common_1.NotFoundException('Purchase request not found.');
        if (req.status !== 'PENDING')
            throw new common_1.BadRequestException('Only pending requests can be approved.');
        if (!req.supplierStatus || req.supplierStatus === 'PENDING') {
            throw new common_1.BadRequestException('Cannot approve: Supplier has not responded yet. Wait for supplier to accept the request.');
        }
        if (req.supplierStatus === 'REJECTED') {
            throw new common_1.BadRequestException('Cannot approve: Supplier has rejected this request.');
        }
        if (req.supplierStatus === 'COUNTERPROPOSED') {
            throw new common_1.BadRequestException('Cannot approve: Supplier has submitted a counterproposal. Please review and accept/reject the counterproposal first.');
        }
        if (req.supplierStatus === 'COUNTER_REJECTED') {
            throw new common_1.BadRequestException('Cannot approve: The counterproposal was rejected. Request cannot proceed.');
        }
        if (req.supplierStatus !== 'ACCEPTED') {
            throw new common_1.BadRequestException('Cannot approve: Supplier must explicitly accept the final terms before manager approval.');
        }
        const updated = await this.prisma.purchaseRequest.update({
            where: { id },
            data: { status: 'APPROVED', approvedById, approvedAt: new Date() },
        });
        await this.notificationsService?.resolveActionableNotifications('PURCHASE_REQUEST', id);
        return updated;
    }
    async rejectRequest(id, approvedById, reason) {
        const req = await this.prisma.purchaseRequest.findUnique({ where: { id } });
        if (!req)
            throw new common_1.NotFoundException('Purchase request not found.');
        if (req.status !== 'PENDING')
            throw new common_1.BadRequestException('Only pending requests can be rejected.');
        const updated = await this.prisma.purchaseRequest.update({
            where: { id },
            data: { status: 'REJECTED', approvedById, approvedAt: new Date(), rejectionReason: reason },
        });
        await this.notificationsService?.resolveActionableNotifications('PURCHASE_REQUEST', id);
        return updated;
    }
    async createPurchaseOrder(purchaseRequestId) {
        const req = await this.prisma.purchaseRequest.findUnique({
            where: { id: purchaseRequestId },
            include: { purchase_orders: true },
        });
        if (!req)
            throw new common_1.NotFoundException('Purchase request not found.');
        if (req.status !== 'APPROVED')
            throw new common_1.BadRequestException('Request must be approved first.');
        if (req.supplierStatus !== 'ACCEPTED') {
            throw new common_1.BadRequestException('Cannot create Purchase Order: Supplier must accept the request before PO creation.');
        }
        if (req.purchase_orders)
            throw new common_1.BadRequestException('Purchase order already created for this request.');
        const count = await this.prisma.purchaseOrder.count();
        const orderNo = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
        const finalQuantityKg = req.quantityKg;
        const finalPricePerKg = req.estimatedPricePerKg;
        const finalTotalAmount = finalQuantityKg * finalPricePerKg;
        const po = await this.prisma.purchaseOrder.create({
            data: {
                orderNo,
                supplierId: req.supplierId,
                purchaseRequestId: req.id,
                quantityKg: finalQuantityKg,
                agreedPricePerKg: finalPricePerKg,
                totalAmount: finalTotalAmount,
                status: 'SENT',
                sentAt: new Date(),
            },
            include: {
                suppliers: true,
                purchase_requests: { include: { coffee_origins: true } },
            },
        });
        await this.notificationsService?.notifyPurchaseOrderCreated(po);
        return po;
    }
    async findAllOrders(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.purchaseOrder.findMany({
                skip, take: limit,
                orderBy: { createdAt: 'desc' },
                include: { suppliers: { select: { name: true } } },
            }),
            this.prisma.purchaseOrder.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getOutstandingPOs() {
        return this.prisma.purchaseOrder.findMany({
            where: {
                status: { in: ['SENT', 'PARTIALLY_RECEIVED'] },
            },
            orderBy: { createdAt: 'desc' },
            include: {
                suppliers: {
                    select: { id: true, name: true, email: true, phone: true },
                },
                purchase_requests: {
                    include: {
                        coffee_origins: {
                            select: { id: true, name: true, code: true, region: true },
                        },
                    },
                },
                receiving_records: {
                    select: { id: true, grnNo: true, netWeightKg: true, acceptedWeightKg: true, status: true },
                },
            },
        });
    }
    async getPOForReceiving(poId) {
        const po = await this.prisma.purchaseOrder.findUnique({
            where: { id: poId },
            include: {
                suppliers: true,
                purchase_requests: {
                    include: {
                        coffee_origins: true,
                    },
                },
                receiving_records: {
                    select: { id: true, grnNo: true, netWeightKg: true, acceptedWeightKg: true, status: true, createdAt: true },
                },
            },
        });
        if (!po) {
            throw new common_1.NotFoundException('Purchase Order not found');
        }
        const receivedQty = po.receiving_records
            .filter(r => ['ACCEPTED', 'CONFIRMED'].includes(r.status))
            .reduce((sum, r) => sum + (r.acceptedWeightKg || r.netWeightKg), 0);
        const remainingQty = Math.max(0, po.quantityKg - receivedQty);
        return {
            ...po,
            receivedQuantity: receivedQty,
            remainingQuantity: remainingQty,
            isFullyReceived: remainingQty <= 0,
        };
    }
};
exports.ProcurementService = ProcurementService;
exports.ProcurementService = ProcurementService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], ProcurementService);
//# sourceMappingURL=procurement.service.js.map