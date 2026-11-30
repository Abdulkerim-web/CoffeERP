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
exports.SalesCommissionsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const commission_constants_1 = require("./commission.constants");
let SalesCommissionsService = class SalesCommissionsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getCommissionRateBps(tx) {
        const client = tx ?? this.prisma;
        const setting = await client.systemSetting.findUnique({
            where: { key: commission_constants_1.SALES_COMMISSION_SETTING_KEY },
        });
        if (setting?.value) {
            const parsed = parseInt(setting.value, 10);
            if (Number.isFinite(parsed) && parsed > 0 && parsed <= 5000) {
                return parsed;
            }
        }
        return commission_constants_1.SALES_COMMISSION_RATE_BPS;
    }
    async accrueCommissionForPaymentTx(tx, paymentTxn) {
        const customer = await tx.customer.findUnique({
            where: { id: paymentTxn.customerId },
            select: { id: true, salesRepresentativeId: true },
        });
        if (!customer || !customer.salesRepresentativeId) {
            return null;
        }
        const existing = await tx.salesCommission.findUnique({
            where: { paymentTransactionId: paymentTxn.id },
        });
        if (existing) {
            return existing;
        }
        const rateBps = await this.getCommissionRateBps(tx);
        const paymentAmount = (0, commission_constants_1.roundCurrency)(Number(paymentTxn.amount));
        const commissionAmount = (0, commission_constants_1.calculateCommissionAmount)(paymentAmount, rateBps);
        if (commissionAmount <= 0) {
            return null;
        }
        const currentYear = new Date(paymentTxn.paymentDate || Date.now()).getFullYear();
        const count = await tx.salesCommission.count();
        let nextNum = count + 1;
        let commissionNo = `COM-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        while (await tx.salesCommission.findUnique({ where: { commissionNo } })) {
            nextNum++;
            commissionNo = `COM-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        }
        const rateDecimal = (rateBps / 10000).toFixed(4);
        return tx.salesCommission.create({
            data: {
                commissionNo,
                salesRepresentativeId: customer.salesRepresentativeId,
                customerId: customer.id,
                paymentTransactionId: paymentTxn.id,
                receivableId: paymentTxn.receivableId,
                paymentDate: paymentTxn.paymentDate || new Date(),
                paymentAmount: paymentAmount.toFixed(2),
                commissionRate: rateDecimal,
                commissionAmount: commissionAmount.toFixed(2),
                paidAmount: '0.00',
                outstandingAmount: commissionAmount.toFixed(2),
                status: client_1.CommissionStatus.UNPAID,
            },
        });
    }
    async reverseCommissionForPayment(paymentTransactionId, reason, userId) {
        return this.prisma.$transaction(async (tx) => {
            const commission = await tx.salesCommission.findUnique({
                where: { paymentTransactionId },
            });
            if (!commission) {
                throw new common_1.NotFoundException('Commission record for this payment not found.');
            }
            if (commission.status === client_1.CommissionStatus.REVERSED) {
                return commission;
            }
            if (Number(commission.paidAmount) > 0) {
                throw new common_1.BadRequestException('Cannot reverse a commission that already has settlement payments recorded.');
            }
            const updated = await tx.salesCommission.update({
                where: { id: commission.id },
                data: {
                    status: client_1.CommissionStatus.REVERSED,
                    outstandingAmount: '0.00',
                    reversedAt: new Date(),
                    reversalReason: reason,
                    reversedById: userId,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SalesCommission',
                    entityId: commission.id,
                    oldValues: { status: commission.status, outstandingAmount: commission.outstandingAmount },
                    newValues: { status: client_1.CommissionStatus.REVERSED, reversalReason: reason },
                },
            });
            return updated;
        });
    }
    async getDashboardSummary() {
        const rateBps = await this.getCommissionRateBps();
        const [attributedOrdersAgg, attributedPaymentsAgg, commissionsAgg, repsWithBalanceRows, activeRepsCount, attributedCustomersCount,] = await Promise.all([
            this.prisma.order.aggregate({
                _sum: { totalAmount: true },
                where: {
                    customers: { salesRepresentativeId: { not: null } },
                    status: { notIn: ['CANCELLED', 'REJECTED'] },
                },
            }),
            this.prisma.paymentTransaction.aggregate({
                _sum: { amount: true },
                where: {
                    customers: { salesRepresentativeId: { not: null } },
                },
            }),
            this.prisma.salesCommission.aggregate({
                _sum: {
                    commissionAmount: true,
                    paidAmount: true,
                    outstandingAmount: true,
                },
                where: { status: { not: client_1.CommissionStatus.REVERSED } },
            }),
            this.prisma.salesCommission.groupBy({
                by: ['salesRepresentativeId'],
                where: {
                    status: { in: [client_1.CommissionStatus.UNPAID, client_1.CommissionStatus.PARTIALLY_PAID] },
                    outstandingAmount: { gt: 0 },
                },
            }),
            this.prisma.salesRepresentative.count({ where: { status: 'ACTIVE' } }),
            this.prisma.customer.count({ where: { salesRepresentativeId: { not: null }, isActive: true } }),
        ]);
        return {
            commissionRatePercent: rateBps / 100,
            totalAttributedCustomerSales: (0, commission_constants_1.roundCurrency)(Number(attributedOrdersAgg._sum.totalAmount || 0)),
            totalAttributedPaymentsCollected: (0, commission_constants_1.roundCurrency)(Number(attributedPaymentsAgg._sum.amount || 0)),
            totalCommissionAccrued: (0, commission_constants_1.roundCurrency)(Number(commissionsAgg._sum.commissionAmount || 0)),
            totalCommissionPaid: (0, commission_constants_1.roundCurrency)(Number(commissionsAgg._sum.paidAmount || 0)),
            totalCommissionOutstanding: (0, commission_constants_1.roundCurrency)(Number(commissionsAgg._sum.outstandingAmount || 0)),
            repsWithOutstandingBalance: repsWithBalanceRows.length,
            activeRepsCount,
            attributedCustomersCount,
        };
    }
    async getLedger(query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {
            ...(query.salesRepresentativeId && { salesRepresentativeId: query.salesRepresentativeId }),
            ...(query.customerId && { customerId: query.customerId }),
            ...(query.status && { status: query.status }),
            ...((query.fromDate || query.toDate) && {
                paymentDate: {
                    ...(query.fromDate && { gte: new Date(query.fromDate) }),
                    ...(query.toDate && { lte: new Date(`${query.toDate}T23:59:59.999Z`) }),
                },
            }),
            ...(query.search?.trim() && {
                OR: [
                    { commissionNo: { contains: query.search.trim(), mode: 'insensitive' } },
                    { sales_representative: { repCode: { contains: query.search.trim(), mode: 'insensitive' } } },
                    { sales_representative: { fullName: { contains: query.search.trim(), mode: 'insensitive' } } },
                    { customer: { name: { contains: query.search.trim(), mode: 'insensitive' } } },
                    { payment_transaction: { paymentNo: { contains: query.search.trim(), mode: 'insensitive' } } },
                    { receivable: { invoiceNo: { contains: query.search.trim(), mode: 'insensitive' } } },
                ],
            }),
        };
        const allowedSort = new Set(['paymentDate', 'commissionAmount', 'outstandingAmount', 'createdAt']);
        const sortBy = allowedSort.has(query.sortBy || '') ? query.sortBy : 'paymentDate';
        const sortOrder = query.order === 'asc' ? 'asc' : 'desc';
        const [rows, total] = await Promise.all([
            this.prisma.salesCommission.findMany({
                where,
                skip,
                take: limit,
                orderBy: { [sortBy]: sortOrder },
                include: {
                    sales_representative: {
                        select: { id: true, repCode: true, fullName: true, status: true },
                    },
                    customer: {
                        select: { id: true, customerId: true, name: true },
                    },
                    payment_transaction: {
                        select: { id: true, paymentNo: true, method: true, reference: true, paymentDate: true },
                    },
                    receivable: {
                        select: { id: true, invoiceNo: true },
                    },
                    allocations: {
                        include: {
                            commission_payment: {
                                select: { id: true, settlementNo: true, paymentDate: true, paymentMethod: true, reference: true },
                            },
                        },
                    },
                },
            }),
            this.prisma.salesCommission.count({ where }),
        ]);
        const data = rows.map((r) => ({
            ...r,
            paymentAmount: Number(r.paymentAmount),
            commissionRate: Number(r.commissionRate),
            commissionAmount: Number(r.commissionAmount),
            paidAmount: Number(r.paidAmount),
            outstandingAmount: Number(r.outstandingAmount),
        }));
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getRepresentativeOutstanding(repId) {
        const rep = await this.prisma.salesRepresentative.findUnique({
            where: { id: repId },
            select: { id: true, repCode: true, fullName: true, phone: true, status: true },
        });
        if (!rep) {
            throw new common_1.NotFoundException('Sales representative not found.');
        }
        const commissions = await this.prisma.salesCommission.findMany({
            where: {
                salesRepresentativeId: repId,
                status: { in: [client_1.CommissionStatus.UNPAID, client_1.CommissionStatus.PARTIALLY_PAID] },
                outstandingAmount: { gt: 0 },
            },
            orderBy: [{ paymentDate: 'asc' }, { createdAt: 'asc' }],
            include: {
                customer: { select: { id: true, customerId: true, name: true } },
                payment_transaction: { select: { id: true, paymentNo: true, paymentDate: true } },
                receivable: { select: { id: true, invoiceNo: true } },
            },
        });
        const mapped = commissions.map((c) => ({
            ...c,
            paymentAmount: Number(c.paymentAmount),
            commissionRate: Number(c.commissionRate),
            commissionAmount: Number(c.commissionAmount),
            paidAmount: Number(c.paidAmount),
            outstandingAmount: Number(c.outstandingAmount),
        }));
        const totalOutstanding = (0, commission_constants_1.roundCurrency)(mapped.reduce((sum, c) => sum + c.outstandingAmount, 0));
        return {
            representative: rep,
            totalOutstanding,
            commissions: mapped,
        };
    }
    async payCommission(dto, recordedById) {
        const requestedTotal = (0, commission_constants_1.roundCurrency)(Number(dto.totalAmount));
        if (!Number.isFinite(requestedTotal) || requestedTotal <= 0) {
            throw new common_1.BadRequestException('Commission payment amount must be greater than zero.');
        }
        return this.prisma.$transaction(async (tx) => {
            const rep = await tx.salesRepresentative.findUnique({
                where: { id: dto.salesRepresentativeId },
                select: { id: true, repCode: true, fullName: true },
            });
            if (!rep) {
                throw new common_1.NotFoundException('Sales representative not found.');
            }
            const eligible = await tx.salesCommission.findMany({
                where: {
                    salesRepresentativeId: rep.id,
                    status: { in: [client_1.CommissionStatus.UNPAID, client_1.CommissionStatus.PARTIALLY_PAID] },
                    outstandingAmount: { gt: 0 },
                },
                orderBy: [{ paymentDate: 'asc' }, { createdAt: 'asc' }],
            });
            const totalAvailable = (0, commission_constants_1.roundCurrency)(eligible.reduce((sum, c) => sum + Number(c.outstandingAmount), 0));
            if (totalAvailable <= 0) {
                throw new common_1.BadRequestException(`${rep.fullName} (${rep.repCode}) has no outstanding commission balance.`);
            }
            if (requestedTotal > totalAvailable + 0.001) {
                throw new common_1.BadRequestException(`Payment amount (ETB ${requestedTotal.toFixed(2)}) exceeds available outstanding commission (ETB ${totalAvailable.toFixed(2)}).`);
            }
            const allocationPlan = [];
            if (dto.allocations && dto.allocations.length > 0) {
                const seenIds = new Set();
                let allocSum = 0;
                const byId = new Map(eligible.map((c) => [c.id, c]));
                for (const item of dto.allocations) {
                    if (seenIds.has(item.salesCommissionId)) {
                        throw new common_1.BadRequestException('Duplicate commission entry in allocations.');
                    }
                    seenIds.add(item.salesCommissionId);
                    const comm = byId.get(item.salesCommissionId);
                    if (!comm) {
                        throw new common_1.BadRequestException(`Commission '${item.salesCommissionId}' is not eligible or does not belong to this representative.`);
                    }
                    const amt = (0, commission_constants_1.roundCurrency)(Number(item.amount));
                    if (amt <= 0) {
                        throw new common_1.BadRequestException('Allocated amount must be positive.');
                    }
                    const out = (0, commission_constants_1.roundCurrency)(Number(comm.outstandingAmount));
                    if (amt > out + 0.001) {
                        throw new common_1.BadRequestException(`Allocated amount (ETB ${amt.toFixed(2)}) exceeds outstanding balance (ETB ${out.toFixed(2)}) for ${comm.commissionNo}.`);
                    }
                    allocSum = (0, commission_constants_1.roundCurrency)(allocSum + amt);
                    allocationPlan.push({ commission: comm, amount: amt });
                }
                if (Math.abs(allocSum - requestedTotal) > 0.01) {
                    throw new common_1.BadRequestException(`Sum of selected allocations (ETB ${allocSum.toFixed(2)}) must equal total payment amount (ETB ${requestedTotal.toFixed(2)}).`);
                }
            }
            else {
                let remaining = requestedTotal;
                for (const comm of eligible) {
                    if (remaining <= 0.001)
                        break;
                    const out = (0, commission_constants_1.roundCurrency)(Number(comm.outstandingAmount));
                    const take = (0, commission_constants_1.roundCurrency)(Math.min(remaining, out));
                    if (take > 0) {
                        allocationPlan.push({ commission: comm, amount: take });
                        remaining = (0, commission_constants_1.roundCurrency)(remaining - take);
                    }
                }
            }
            const currentYear = new Date().getFullYear();
            const count = await tx.salesCommissionPayment.count();
            let nextNum = count + 1;
            let settlementNo = `CPAY-${currentYear}-${String(nextNum).padStart(4, '0')}`;
            while (await tx.salesCommissionPayment.findUnique({ where: { settlementNo } })) {
                nextNum++;
                settlementNo = `CPAY-${currentYear}-${String(nextNum).padStart(4, '0')}`;
            }
            const settlement = await tx.salesCommissionPayment.create({
                data: {
                    settlementNo,
                    salesRepresentativeId: rep.id,
                    totalAmount: requestedTotal.toFixed(2),
                    paymentMethod: dto.paymentMethod,
                    reference: dto.reference?.trim() || null,
                    notes: dto.notes?.trim() || null,
                    recordedById,
                },
            });
            for (const plan of allocationPlan) {
                const c = plan.commission;
                const prevPaid = (0, commission_constants_1.roundCurrency)(Number(c.paidAmount));
                const commAmt = (0, commission_constants_1.roundCurrency)(Number(c.commissionAmount));
                const newPaid = (0, commission_constants_1.roundCurrency)(prevPaid + plan.amount);
                const newOutstanding = Math.max(0, (0, commission_constants_1.roundCurrency)(commAmt - newPaid));
                const newStatus = newOutstanding <= 0.001 ? client_1.CommissionStatus.PAID : client_1.CommissionStatus.PARTIALLY_PAID;
                const updated = await tx.salesCommission.updateMany({
                    where: {
                        id: c.id,
                        outstandingAmount: { gte: plan.amount },
                        status: { in: [client_1.CommissionStatus.UNPAID, client_1.CommissionStatus.PARTIALLY_PAID] },
                    },
                    data: {
                        paidAmount: newPaid.toFixed(2),
                        outstandingAmount: newOutstanding.toFixed(2),
                        status: newStatus,
                    },
                });
                if (updated.count === 0) {
                    throw new common_1.ConflictException(`Commission ${c.commissionNo} was modified concurrently. Please refresh and retry.`);
                }
                await tx.commissionPaymentAllocation.create({
                    data: {
                        commissionPaymentId: settlement.id,
                        salesCommissionId: c.id,
                        allocatedAmount: plan.amount.toFixed(2),
                    },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId: recordedById,
                    action: 'CREATE',
                    entityType: 'SalesCommissionPayment',
                    entityId: settlement.id,
                    newValues: {
                        settlementNo,
                        salesRepresentativeId: rep.id,
                        repCode: rep.repCode,
                        totalAmount: requestedTotal,
                        paymentMethod: dto.paymentMethod,
                        reference: dto.reference || null,
                        settledCommissionCount: allocationPlan.length,
                    },
                },
            });
            return this.getPaymentByIdTx(tx, settlement.id);
        }, {
            isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable,
            maxWait: 15000,
            timeout: 30000,
        });
    }
    async getPaymentByIdTx(tx, id) {
        const payment = await tx.salesCommissionPayment.findUnique({
            where: { id },
            include: {
                sales_representative: { select: { id: true, repCode: true, fullName: true } },
                recorded_by: { select: { id: true, name: true, email: true } },
                allocations: {
                    include: {
                        sales_commission: {
                            select: {
                                id: true,
                                commissionNo: true,
                                commissionAmount: true,
                                paidAmount: true,
                                outstandingAmount: true,
                                status: true,
                                customer: { select: { id: true, name: true, customerId: true } },
                            },
                        },
                    },
                },
            },
        });
        if (!payment)
            throw new common_1.NotFoundException('Commission settlement record not found.');
        return {
            ...payment,
            totalAmount: Number(payment.totalAmount),
            allocations: payment.allocations.map((a) => ({
                ...a,
                allocatedAmount: Number(a.allocatedAmount),
                sales_commission: {
                    ...a.sales_commission,
                    commissionAmount: Number(a.sales_commission.commissionAmount),
                    paidAmount: Number(a.sales_commission.paidAmount),
                    outstandingAmount: Number(a.sales_commission.outstandingAmount),
                },
            })),
        };
    }
    async getPaymentHistory(query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {
            ...(query.salesRepresentativeId && { salesRepresentativeId: query.salesRepresentativeId }),
            ...(query.search?.trim() && {
                OR: [
                    { settlementNo: { contains: query.search.trim(), mode: 'insensitive' } },
                    { reference: { contains: query.search.trim(), mode: 'insensitive' } },
                    { sales_representative: { fullName: { contains: query.search.trim(), mode: 'insensitive' } } },
                    { sales_representative: { repCode: { contains: query.search.trim(), mode: 'insensitive' } } },
                ],
            }),
        };
        const [rows, total] = await Promise.all([
            this.prisma.salesCommissionPayment.findMany({
                where,
                skip,
                take: limit,
                orderBy: { paymentDate: 'desc' },
                include: {
                    sales_representative: { select: { id: true, repCode: true, fullName: true } },
                    recorded_by: { select: { id: true, name: true, email: true } },
                    allocations: {
                        include: {
                            sales_commission: {
                                select: {
                                    id: true,
                                    commissionNo: true,
                                    customer: { select: { id: true, name: true } },
                                },
                            },
                        },
                    },
                },
            }),
            this.prisma.salesCommissionPayment.count({ where }),
        ]);
        const data = rows.map((p) => ({
            ...p,
            totalAmount: Number(p.totalAmount),
            allocations: p.allocations.map((a) => ({
                ...a,
                allocatedAmount: Number(a.allocatedAmount),
            })),
        }));
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getPaymentById(id) {
        return this.getPaymentByIdTx(this.prisma, id);
    }
};
exports.SalesCommissionsService = SalesCommissionsService;
exports.SalesCommissionsService = SalesCommissionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SalesCommissionsService);
//# sourceMappingURL=sales-commissions.service.js.map