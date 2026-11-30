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
exports.SupplierPortalService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
let SupplierPortalService = class SupplierPortalService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getSupplierDashboard(userId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
            include: {
                purchase_orders: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                },
                receiving_records: {
                    orderBy: { receivedDate: 'desc' },
                    take: 10,
                    include: {
                        quality_inspections: true,
                    },
                },
            },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const totalOrders = await this.prisma.purchaseOrder.count({
            where: { supplierId: supplier.id },
        });
        const pendingOrders = await this.prisma.purchaseOrder.count({
            where: { supplierId: supplier.id, status: { in: ['DRAFT', 'SENT'] } },
        });
        const completedDeliveries = await this.prisma.receivingRecord.count({
            where: { supplierId: supplier.id, status: 'CONFIRMED' },
        });
        const qualityInspections = await this.prisma.qualityInspection.findMany({
            where: {
                receiving_records: { supplierId: supplier.id },
            },
        });
        const passedInspections = qualityInspections.filter(q => q.result === 'PASSED').length;
        const qualityPassRate = qualityInspections.length > 0
            ? Math.round((passedInspections / qualityInspections.length) * 100)
            : 0;
        return {
            supplier: {
                id: supplier.id,
                supplierId: supplier.supplierId,
                name: supplier.name,
                rating: supplier.rating,
                performanceScore: supplier.performanceScore,
                onTimeDeliveryPct: supplier.onTimeDeliveryPct,
                qualityPassPct: supplier.qualityPassPct,
                origins: supplier.origins,
            },
            statistics: {
                totalOrders,
                pendingOrders,
                completedDeliveries,
                qualityPassRate,
                totalQualityInspections: qualityInspections.length,
            },
            recentOrders: supplier.purchase_orders.slice(0, 5),
            recentDeliveries: supplier.receiving_records.slice(0, 5),
        };
    }
    async getSupplierProfile(userId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        return supplier;
    }
    async getPurchaseOrders(userId, status) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        return this.prisma.purchaseOrder.findMany({
            where: {
                supplierId: supplier.id,
                ...(status && { status }),
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    async getPurchaseOrderDetails(userId, orderId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const order = await this.prisma.purchaseOrder.findUnique({
            where: { id: orderId },
            include: {
                purchase_requests: {
                    include: {
                        coffee_origins: true,
                    },
                },
                receiving_records: {
                    include: {
                        quality_inspections: true,
                    },
                },
            },
        });
        if (!order) {
            throw new common_1.NotFoundException('Purchase order not found');
        }
        if (order.supplierId !== supplier.id) {
            throw new common_1.ForbiddenException('Access denied to this purchase order');
        }
        return order;
    }
    async getDeliveries(userId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        return this.prisma.receivingRecord.findMany({
            where: { supplierId: supplier.id },
            include: {
                purchase_orders: true,
                quality_inspections: true,
            },
            orderBy: { receivedDate: 'desc' },
        });
    }
    async getQualityResults(userId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const inspections = await this.prisma.qualityInspection.findMany({
            where: {
                receiving_records: { supplierId: supplier.id },
            },
            include: {
                receiving_records: true,
                coffee_origins: true,
                users: {
                    select: {
                        name: true,
                        employeeId: true,
                    },
                },
            },
            orderBy: { inspectedAt: 'desc' },
        });
        return inspections;
    }
    async getPaymentInformation(userId) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { userId },
        });
        if (!supplier) {
            throw new common_1.NotFoundException('Supplier profile not found');
        }
        const orders = await this.prisma.purchaseOrder.findMany({
            where: { supplierId: supplier.id },
            select: {
                id: true,
                orderNo: true,
                quantityKg: true,
                totalAmount: true,
                currency: true,
                status: true,
                deliveryDate: true,
                createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
        });
        const totalOrderValue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
        const completedOrders = orders.filter(o => ['DELIVERED', 'COMPLETED'].includes(o.status));
        const paidAmount = completedOrders.reduce((sum, o) => sum + o.totalAmount, 0);
        const pendingAmount = totalOrderValue - paidAmount;
        return {
            totalOrderValue,
            paidAmount,
            pendingAmount,
            orders,
        };
    }
    async getSupplierPayments(userId) {
        const supplier = await this.prisma.supplier.findUnique({ where: { userId } });
        if (!supplier)
            throw new common_1.NotFoundException('Supplier profile not found');
        const [payables, payments] = await Promise.all([
            this.prisma.supplierPayable.findMany({
                where: { supplierId: supplier.id },
                orderBy: { createdAt: 'desc' },
                include: {
                    purchase_orders: { select: { id: true, orderNo: true, quantityKg: true, agreedPricePerKg: true } },
                    receiving_records: { select: { id: true, grnNo: true, acceptedWeightKg: true } },
                },
            }),
            this.prisma.supplierPayment.findMany({
                where: { supplierId: supplier.id },
                orderBy: { paymentDate: 'desc' },
                include: {
                    supplier_payables: {
                        select: {
                            id: true,
                            payableNo: true,
                            totalAmount: true,
                            balance: true,
                            status: true,
                            purchase_orders: { select: { orderNo: true } },
                        },
                    },
                },
            }),
        ]);
        return {
            payables,
            payments,
        };
    }
    async confirmPaymentReceipt(userId, paymentId, notes) {
        const supplier = await this.prisma.supplier.findUnique({ where: { userId } });
        if (!supplier)
            throw new common_1.NotFoundException('Supplier profile not found');
        const payment = await this.prisma.supplierPayment.findFirst({
            where: { id: paymentId, supplierId: supplier.id },
        });
        if (!payment) {
            throw new common_1.NotFoundException('Payment record not found for your supplier account.');
        }
        if (payment.status === client_1.SupplierPaymentStatus.SUPPLIER_CONFIRMED) {
            return payment;
        }
        if (payment.status === client_1.SupplierPaymentStatus.DISPUTED) {
            throw new common_1.BadRequestException('A disputed payment cannot be confirmed directly.');
        }
        const updated = await this.prisma.$transaction(async (tx) => {
            const u = await tx.supplierPayment.update({
                where: { id: payment.id },
                data: {
                    status: client_1.SupplierPaymentStatus.SUPPLIER_CONFIRMED,
                    supplierConfirmedAt: new Date(),
                    supplierNotes: notes?.trim() || null,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'APPROVE',
                    entityType: 'SupplierPaymentConfirmation',
                    entityId: payment.id,
                    entityNo: payment.paymentNo,
                    oldValues: { status: payment.status },
                    newValues: { status: client_1.SupplierPaymentStatus.SUPPLIER_CONFIRMED, supplierNotes: notes?.trim() || null },
                    notes: `Supplier ${supplier.name} confirmed receipt of ${payment.paymentNo} (ETB ${payment.amount})`,
                },
            });
            return u;
        });
        const financeUsers = await this.prisma.user.findMany({
            where: { role: { in: [client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER] }, status: 'ACTIVE' },
            select: { id: true },
        });
        if (financeUsers.length > 0) {
            await this.prisma.notification.createMany({
                data: financeUsers.map((u) => ({
                    userId: u.id,
                    type: 'PAYMENT',
                    title: `Supplier Confirmed Payment — ${payment.paymentNo}`,
                    message: `${supplier.name} confirmed receipt of payment ${payment.paymentNo} (ETB ${payment.amount.toLocaleString()}).`,
                    entityType: 'SupplierPayment',
                    entityId: payment.id,
                })),
            }).catch(() => { });
        }
        return updated;
    }
    async disputePayment(userId, paymentId, reason) {
        if (!reason || reason.trim().length < 5) {
            throw new common_1.BadRequestException('Please provide a clear discrepancy reason (at least 5 characters).');
        }
        const supplier = await this.prisma.supplier.findUnique({ where: { userId } });
        if (!supplier)
            throw new common_1.NotFoundException('Supplier profile not found');
        const payment = await this.prisma.supplierPayment.findFirst({
            where: { id: paymentId, supplierId: supplier.id },
        });
        if (!payment) {
            throw new common_1.NotFoundException('Payment record not found for your supplier account.');
        }
        if (payment.status === client_1.SupplierPaymentStatus.SUPPLIER_CONFIRMED) {
            throw new common_1.BadRequestException('Already confirmed payment cannot be disputed.');
        }
        const updated = await this.prisma.$transaction(async (tx) => {
            const u = await tx.supplierPayment.update({
                where: { id: payment.id },
                data: {
                    status: client_1.SupplierPaymentStatus.DISPUTED,
                    supplierDisputedAt: new Date(),
                    disputeReason: reason.trim(),
                },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SupplierPaymentDispute',
                    entityId: payment.id,
                    entityNo: payment.paymentNo,
                    oldValues: { status: payment.status },
                    newValues: { status: client_1.SupplierPaymentStatus.DISPUTED, disputeReason: reason.trim() },
                    notes: `Supplier ${supplier.name} reported discrepancy on ${payment.paymentNo}: ${reason.trim()}`,
                },
            });
            return u;
        });
        const financeUsers = await this.prisma.user.findMany({
            where: { role: { in: [client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER] }, status: 'ACTIVE' },
            select: { id: true },
        });
        if (financeUsers.length > 0) {
            await this.prisma.notification.createMany({
                data: financeUsers.map((u) => ({
                    userId: u.id,
                    type: 'PAYMENT',
                    title: `Payment Disputed by Supplier — ${payment.paymentNo}`,
                    message: `${supplier.name} reported a discrepancy on ${payment.paymentNo} (ETB ${payment.amount.toLocaleString()}): "${reason.trim()}"`,
                    entityType: 'SupplierPayment',
                    entityId: payment.id,
                })),
            }).catch(() => { });
        }
        return updated;
    }
};
exports.SupplierPortalService = SupplierPortalService;
exports.SupplierPortalService = SupplierPortalService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SupplierPortalService);
//# sourceMappingURL=supplier-portal.service.js.map