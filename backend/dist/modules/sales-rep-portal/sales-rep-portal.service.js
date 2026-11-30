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
exports.SalesRepPortalService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
const bcrypt = require("bcrypt");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const sales_commissions_service_1 = require("../sales-commissions/sales-commissions.service");
const commission_constants_1 = require("../sales-commissions/commission.constants");
const sales_representatives_service_1 = require("../sales-representatives/sales-representatives.service");
const fs = require("fs");
const path = require("path");
let SalesRepPortalService = class SalesRepPortalService {
    constructor(prisma, commissionsService) {
        this.prisma = prisma;
        this.commissionsService = commissionsService;
    }
    async resolveRep(userId) {
        const rep = await this.prisma.salesRepresentative.findUnique({
            where: { userId },
        });
        if (!rep) {
            throw new common_1.ForbiddenException('Your user account is not linked to a Sales Representative profile.');
        }
        return rep;
    }
    getPeriodBounds(period) {
        const now = new Date();
        if (period === 'quarter') {
            const qMonth = Math.floor(now.getMonth() / 3) * 3;
            const start = new Date(now.getFullYear(), qMonth, 1);
            const prevStart = new Date(now.getFullYear(), qMonth - 3, 1);
            const prevEnd = new Date(start.getTime() - 1);
            return { start, prevStart, prevEnd };
        }
        if (period === 'year') {
            const start = new Date(now.getFullYear(), 0, 1);
            const prevStart = new Date(now.getFullYear() - 1, 0, 1);
            const prevEnd = new Date(start.getTime() - 1);
            return { start, prevStart, prevEnd };
        }
        if (period === 'all') {
            return { start: null, prevStart: null, prevEnd: null };
        }
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const prevEnd = new Date(start.getTime() - 1);
        return { start, prevStart, prevEnd };
    }
    async getDashboard(userId, period = 'month') {
        const rep = await this.resolveRep(userId);
        const rateBps = await this.commissionsService.getCommissionRateBps();
        const { start, prevStart, prevEnd } = this.getPeriodBounds(period);
        const [customers, orders, payments, commissions,] = await Promise.all([
            this.prisma.customer.findMany({
                where: { salesRepresentativeId: rep.id },
                select: { id: true, customerId: true, name: true, isActive: true, createdAt: true },
            }),
            this.prisma.order.findMany({
                where: {
                    customers: { salesRepresentativeId: rep.id },
                    status: { notIn: ['CANCELLED', 'REJECTED'] },
                },
                select: {
                    id: true,
                    orderNo: true,
                    totalAmount: true,
                    status: true,
                    createdAt: true,
                    customers: { select: { id: true, name: true } },
                },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.paymentTransaction.findMany({
                where: { customers: { salesRepresentativeId: rep.id } },
                select: { id: true, amount: true, paymentDate: true },
            }),
            this.prisma.salesCommission.findMany({
                where: {
                    salesRepresentativeId: rep.id,
                    status: { not: client_1.CommissionStatus.REVERSED },
                },
                include: {
                    customer: { select: { id: true, name: true } },
                    payment_transaction: { select: { paymentNo: true } },
                },
                orderBy: { paymentDate: 'desc' },
            }),
        ]);
        const myCustomersCount = customers.length;
        const activeCustomersCount = customers.filter((c) => c.isActive).length;
        const filteredOrders = start
            ? orders.filter((o) => new Date(o.createdAt) >= start)
            : orders;
        const prevOrders = prevStart && prevEnd
            ? orders.filter((o) => {
                const d = new Date(o.createdAt);
                return d >= prevStart && d <= prevEnd;
            })
            : [];
        const totalSalesAllTime = (0, commission_constants_1.roundCurrency)(orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0));
        const periodSales = (0, commission_constants_1.roundCurrency)(filteredOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0));
        const previousPeriodSales = (0, commission_constants_1.roundCurrency)(prevOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0));
        const periodChangePercent = previousPeriodSales > 0
            ? (0, commission_constants_1.roundCurrency)(((periodSales - previousPeriodSales) / previousPeriodSales) * 100)
            : periodSales > 0
                ? 100
                : 0;
        const totalPaymentsCollected = (0, commission_constants_1.roundCurrency)(payments.reduce((s, p) => s + Number(p.amount || 0), 0));
        const totalCommissionEarned = (0, commission_constants_1.roundCurrency)(commissions.reduce((s, c) => s + Number(c.commissionAmount), 0));
        const commissionPaid = (0, commission_constants_1.roundCurrency)(commissions.reduce((s, c) => s + Number(c.paidAmount), 0));
        const outstandingCommission = (0, commission_constants_1.roundCurrency)(commissions.reduce((s, c) => s + Number(c.outstandingAmount), 0));
        const buckets = new Map();
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            buckets.set(key, {
                month: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
                orderValue: 0,
                paymentsCollected: 0,
                commissionEarned: 0,
                customersAcquired: 0,
            });
        }
        const toKey = (dt) => {
            const d = new Date(dt);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        };
        for (const c of customers) {
            const b = buckets.get(toKey(c.createdAt));
            if (b)
                b.customersAcquired += 1;
        }
        for (const o of orders) {
            const b = buckets.get(toKey(o.createdAt));
            if (b)
                b.orderValue = (0, commission_constants_1.roundCurrency)(b.orderValue + Number(o.totalAmount || 0));
        }
        for (const p of payments) {
            const b = buckets.get(toKey(p.paymentDate));
            if (b)
                b.paymentsCollected = (0, commission_constants_1.roundCurrency)(b.paymentsCollected + Number(p.amount || 0));
        }
        for (const comm of commissions) {
            const b = buckets.get(toKey(comm.paymentDate));
            if (b)
                b.commissionEarned = (0, commission_constants_1.roundCurrency)(b.commissionEarned + Number(comm.commissionAmount));
        }
        return {
            representative: {
                id: rep.id,
                repCode: rep.repCode,
                fullName: rep.fullName,
                status: rep.status,
            },
            period,
            commissionRatePercent: rateBps / 100,
            kpis: {
                myCustomersCount,
                activeCustomersCount,
                totalSalesAllTime,
                periodSales,
                previousPeriodSales,
                periodChangePercent,
                totalPaymentsCollected,
                totalCommissionEarned,
                commissionPaid,
                outstandingCommission,
            },
            monthlyTrends: Array.from(buckets.values()),
            recentOrders: orders.slice(0, 5).map((o) => ({
                id: o.id,
                orderNo: o.orderNo,
                customerName: o.customers?.name,
                totalAmount: Number(o.totalAmount),
                status: o.status,
                createdAt: o.createdAt,
            })),
            recentCommissions: commissions.slice(0, 5).map((c) => ({
                id: c.id,
                commissionNo: c.commissionNo,
                customerName: c.customer?.name,
                paymentNo: c.payment_transaction?.paymentNo,
                commissionAmount: Number(c.commissionAmount),
                outstandingAmount: Number(c.outstandingAmount),
                status: c.status,
                paymentDate: c.paymentDate,
            })),
        };
    }
    async getMyCustomers(userId, query) {
        const rep = await this.resolveRep(userId);
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {
            salesRepresentativeId: rep.id,
            ...(query.status === 'ACTIVE' && { isActive: true }),
            ...(query.status === 'INACTIVE' && { isActive: false }),
            ...(query.search?.trim() && {
                OR: [
                    { name: { contains: query.search.trim(), mode: 'insensitive' } },
                    { customerId: { contains: query.search.trim(), mode: 'insensitive' } },
                    { city: { contains: query.search.trim(), mode: 'insensitive' } },
                    { phone: { contains: query.search.trim(), mode: 'insensitive' } },
                ],
            }),
        };
        const allowedSort = new Set(['name', 'customerId', 'createdAt']);
        const sortBy = allowedSort.has(query.sortBy || '') ? query.sortBy : 'createdAt';
        const sortOrder = query.order === 'asc' ? 'asc' : 'desc';
        const [customers, total] = await Promise.all([
            this.prisma.customer.findMany({
                where,
                skip,
                take: limit,
                orderBy: { [sortBy]: sortOrder },
                include: {
                    orders: {
                        where: { status: { notIn: ['CANCELLED', 'REJECTED'] } },
                        select: { id: true, orderNo: true, totalAmount: true, createdAt: true },
                        orderBy: { createdAt: 'desc' },
                    },
                    payment_transactions: {
                        select: { amount: true, paymentDate: true },
                        orderBy: { paymentDate: 'desc' },
                    },
                },
            }),
            this.prisma.customer.count({ where }),
        ]);
        const data = customers.map((c) => {
            const orderCount = c.orders.length;
            const totalSales = (0, commission_constants_1.roundCurrency)(c.orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0));
            const totalPaid = (0, commission_constants_1.roundCurrency)(c.payment_transactions.reduce((s, p) => s + Number(p.amount || 0), 0));
            return {
                id: c.id,
                customerId: c.customerId,
                name: c.name,
                businessType: c.businessType,
                phone: c.phone,
                email: c.email,
                city: c.city,
                contactPerson: c.contactPerson,
                isActive: c.isActive,
                registrationDate: c.createdAt,
                orderCount,
                totalSales,
                totalPaid,
                mostRecentOrderDate: c.orders[0]?.createdAt || null,
                mostRecentOrderNo: c.orders[0]?.orderNo || null,
            };
        });
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getMyCustomerDetail(userId, customerId) {
        const rep = await this.resolveRep(userId);
        const customer = await this.prisma.customer.findFirst({
            where: {
                id: customerId,
                salesRepresentativeId: rep.id,
            },
            include: {
                orders: {
                    orderBy: { createdAt: 'desc' },
                    include: {
                        customer_receivables: {
                            select: {
                                id: true,
                                invoiceNo: true,
                                totalAmount: true,
                                paidAmount: true,
                                balance: true,
                                status: true,
                            },
                        },
                    },
                },
                payment_transactions: {
                    select: { id: true, amount: true },
                },
            },
        });
        if (!customer) {
            throw new common_1.NotFoundException('Customer not found in your attributed portfolio.');
        }
        const activeOrders = customer.orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REJECTED');
        const totalSales = (0, commission_constants_1.roundCurrency)(activeOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0));
        const totalPaid = (0, commission_constants_1.roundCurrency)(customer.payment_transactions.reduce((s, p) => s + Number(p.amount || 0), 0));
        return {
            id: customer.id,
            customerId: customer.customerId,
            name: customer.name,
            businessType: customer.businessType,
            contactPerson: customer.contactPerson,
            phone: customer.phone,
            email: customer.email,
            city: customer.city,
            address: customer.address,
            isActive: customer.isActive,
            registrationDate: customer.createdAt,
            summary: {
                totalOrders: activeOrders.length,
                totalSales,
                totalPaid,
                outstandingReceivable: (0, commission_constants_1.roundCurrency)(customer.orders.reduce((s, o) => s + Number(o.customer_receivables?.balance || 0), 0)),
            },
            orders: customer.orders.map((o) => ({
                id: o.id,
                orderNo: o.orderNo,
                orderDate: o.createdAt,
                status: o.status,
                totalAmount: Number(o.totalAmount),
                invoiceNo: o.customer_receivables?.invoiceNo || null,
                paymentStatus: o.customer_receivables?.status || 'NOT_INVOICED',
                paidAmount: Number(o.customer_receivables?.paidAmount || 0),
                outstandingAmount: Number(o.customer_receivables?.balance || 0),
            })),
        };
    }
    async getMySales(userId, query) {
        const rep = await this.resolveRep(userId);
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        if (query.customerId) {
            const owned = await this.prisma.customer.findFirst({
                where: { id: query.customerId, salesRepresentativeId: rep.id },
                select: { id: true },
            });
            if (!owned) {
                throw new common_1.ForbiddenException('Customer does not belong to your portfolio.');
            }
        }
        const dateFilter = query.fromDate || query.toDate
            ? {
                ...(query.fromDate && { gte: new Date(query.fromDate) }),
                ...(query.toDate && { lte: new Date(`${query.toDate}T23:59:59.999Z`) }),
            }
            : undefined;
        const orderWhere = {
            customers: { salesRepresentativeId: rep.id },
            ...(query.customerId && { customerId: query.customerId }),
            ...(dateFilter && { createdAt: dateFilter }),
            status: { notIn: ['CANCELLED', 'REJECTED'] },
        };
        const [allMatchingOrders, paginatedOrders, totalOrdersCount, paymentsAgg] = await Promise.all([
            this.prisma.order.findMany({
                where: orderWhere,
                select: {
                    id: true,
                    status: true,
                    totalAmount: true,
                    customerId: true,
                    customers: { select: { id: true, customerId: true, name: true } },
                },
            }),
            this.prisma.order.findMany({
                where: orderWhere,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    customers: { select: { id: true, customerId: true, name: true } },
                    customer_receivables: {
                        select: { invoiceNo: true, status: true, paidAmount: true, balance: true },
                    },
                },
            }),
            this.prisma.order.count({ where: orderWhere }),
            this.prisma.paymentTransaction.aggregate({
                _sum: { amount: true },
                where: {
                    customers: { salesRepresentativeId: rep.id },
                    ...(query.customerId && { customerId: query.customerId }),
                    ...(dateFilter && { paymentDate: dateFilter }),
                },
            }),
        ]);
        const APPROVED_STATUSES = new Set([
            'APPROVED', 'CONFIRMED', 'RESERVED', 'IN_PRODUCTION', 'PACKED',
            'PARTIALLY_FULFILLED', 'FULFILLED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'PAID',
        ]);
        const FULFILLED_STATUSES = new Set(['FULFILLED', 'DELIVERED', 'PAID']);
        let ordersPlacedValue = 0;
        let approvedOrdersCount = 0;
        let approvedOrdersValue = 0;
        let fulfilledOrdersCount = 0;
        let fulfilledOrdersValue = 0;
        const byCustomerMap = new Map();
        for (const o of allMatchingOrders) {
            const amt = Number(o.totalAmount || 0);
            ordersPlacedValue = (0, commission_constants_1.roundCurrency)(ordersPlacedValue + amt);
            if (APPROVED_STATUSES.has(o.status)) {
                approvedOrdersCount++;
                approvedOrdersValue = (0, commission_constants_1.roundCurrency)(approvedOrdersValue + amt);
            }
            if (FULFILLED_STATUSES.has(o.status)) {
                fulfilledOrdersCount++;
                fulfilledOrdersValue = (0, commission_constants_1.roundCurrency)(fulfilledOrdersValue + amt);
            }
            const prev = byCustomerMap.get(o.customerId) || {
                customerId: o.customerId,
                customerCode: o.customers?.customerId || '',
                customerName: o.customers?.name || '',
                ordersCount: 0,
                orderValue: 0,
            };
            prev.ordersCount += 1;
            prev.orderValue = (0, commission_constants_1.roundCurrency)(prev.orderValue + amt);
            byCustomerMap.set(o.customerId, prev);
        }
        return {
            summary: {
                ordersPlacedCount: allMatchingOrders.length,
                ordersPlacedValue,
                approvedOrdersCount,
                approvedOrdersValue,
                fulfilledOrdersCount,
                fulfilledOrdersValue,
                actualPaymentsCollected: (0, commission_constants_1.roundCurrency)(Number(paymentsAgg._sum.amount || 0)),
            },
            salesByCustomer: Array.from(byCustomerMap.values()).sort((a, b) => b.orderValue - a.orderValue),
            orders: (0, pagination_dto_1.paginate)(paginatedOrders.map((o) => ({
                id: o.id,
                orderNo: o.orderNo,
                orderDate: o.createdAt,
                status: o.status,
                totalAmount: Number(o.totalAmount),
                customer: o.customers,
                invoiceNo: o.customer_receivables?.invoiceNo || null,
                paymentStatus: o.customer_receivables?.status || 'NOT_INVOICED',
                paidAmount: Number(o.customer_receivables?.paidAmount || 0),
            })), totalOrdersCount, page, limit),
        };
    }
    async getMyEarnings(userId, query) {
        const rep = await this.resolveRep(userId);
        const rateBps = await this.commissionsService.getCommissionRateBps();
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const ledgerWhere = {
            salesRepresentativeId: rep.id,
            ...(query.status && { status: query.status }),
            ...((query.fromDate || query.toDate) && {
                paymentDate: {
                    ...(query.fromDate && { gte: new Date(query.fromDate) }),
                    ...(query.toDate && { lte: new Date(`${query.toDate}T23:59:59.999Z`) }),
                },
            }),
        };
        const [allCommAgg, currentMonthAgg, ledgerRows, ledgerTotal, settlements,] = await Promise.all([
            this.prisma.salesCommission.aggregate({
                _sum: { commissionAmount: true, paidAmount: true, outstandingAmount: true },
                where: { salesRepresentativeId: rep.id, status: { not: client_1.CommissionStatus.REVERSED } },
            }),
            this.prisma.salesCommission.aggregate({
                _sum: { commissionAmount: true },
                where: {
                    salesRepresentativeId: rep.id,
                    status: { not: client_1.CommissionStatus.REVERSED },
                    paymentDate: { gte: monthStart },
                },
            }),
            this.prisma.salesCommission.findMany({
                where: ledgerWhere,
                skip,
                take: limit,
                orderBy: { paymentDate: 'desc' },
                include: {
                    customer: { select: { id: true, customerId: true, name: true } },
                    payment_transaction: { select: { id: true, paymentNo: true, method: true, reference: true } },
                    receivable: { select: { id: true, invoiceNo: true } },
                    allocations: {
                        include: {
                            commission_payment: {
                                select: { id: true, settlementNo: true, paymentDate: true, paymentMethod: true },
                            },
                        },
                    },
                },
            }),
            this.prisma.salesCommission.count({ where: ledgerWhere }),
            this.prisma.salesCommissionPayment.findMany({
                where: { salesRepresentativeId: rep.id },
                orderBy: { paymentDate: 'desc' },
                include: {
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
        ]);
        return {
            summary: {
                commissionRatePercent: rateBps / 100,
                totalCommissionEarned: (0, commission_constants_1.roundCurrency)(Number(allCommAgg._sum.commissionAmount || 0)),
                totalCommissionPaid: (0, commission_constants_1.roundCurrency)(Number(allCommAgg._sum.paidAmount || 0)),
                outstandingCommission: (0, commission_constants_1.roundCurrency)(Number(allCommAgg._sum.outstandingAmount || 0)),
                currentPeriodCommission: (0, commission_constants_1.roundCurrency)(Number(currentMonthAgg._sum.commissionAmount || 0)),
            },
            ledger: (0, pagination_dto_1.paginate)(ledgerRows.map((r) => ({
                ...r,
                paymentAmount: Number(r.paymentAmount),
                commissionRate: Number(r.commissionRate),
                commissionAmount: Number(r.commissionAmount),
                paidAmount: Number(r.paidAmount),
                outstandingAmount: Number(r.outstandingAmount),
                allocations: r.allocations.map((a) => ({
                    ...a,
                    allocatedAmount: Number(a.allocatedAmount),
                })),
            })), ledgerTotal, page, limit),
            settlements: settlements.map((s) => ({
                ...s,
                totalAmount: Number(s.totalAmount),
                allocations: s.allocations.map((a) => ({
                    ...a,
                    allocatedAmount: Number(a.allocatedAmount),
                })),
            })),
        };
    }
    async getProfile(userId) {
        const rep = await this.resolveRep(userId);
        const rateBps = await this.commissionsService.getCommissionRateBps();
        const [customersCount, user] = await Promise.all([
            this.prisma.customer.count({ where: { salesRepresentativeId: rep.id } }),
            this.prisma.user.findUnique({
                where: { id: userId },
                select: { id: true, email: true, employeeId: true, role: true, status: true, lastLoginAt: true },
            }),
        ]);
        return {
            id: rep.id,
            repCode: rep.repCode,
            fullName: rep.fullName,
            phone: rep.phone,
            additionalContact: rep.additionalContact,
            address: rep.address,
            status: rep.status,
            registeredAt: rep.registeredAt,
            hasIdDocument: Boolean(rep.idDocumentPath),
            idDocumentName: rep.idDocumentName,
            assignedCustomersCount: customersCount,
            commissionRatePercent: rateBps / 100,
            username: user?.employeeId || '',
            account: user,
        };
    }
    async changeUsername(userId, newUsernameRaw) {
        const rep = await this.resolveRep(userId);
        const newUsername = (newUsernameRaw || '').trim().toLowerCase();
        if (!newUsername || newUsername.length < 3 || newUsername.length > 40) {
            throw new common_1.BadRequestException('Username must be between 3 and 40 characters.');
        }
        if (!/^[a-z0-9._-]+$/.test(newUsername)) {
            throw new common_1.BadRequestException('Username may only contain letters, numbers, dots, underscores, and hyphens.');
        }
        const currentUser = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, employeeId: true, email: true },
        });
        if (!currentUser) {
            throw new common_1.ForbiddenException('User account not found.');
        }
        if (currentUser.employeeId.toLowerCase() === newUsername) {
            throw new common_1.BadRequestException('New username must be different from your current username.');
        }
        const collision = await this.prisma.user.findFirst({
            where: {
                id: { not: userId },
                OR: [
                    { employeeId: { equals: newUsername, mode: 'insensitive' } },
                    { email: { equals: newUsername, mode: 'insensitive' } },
                ],
            },
            select: { id: true },
        });
        if (collision) {
            throw new common_1.ConflictException(`Username '${newUsername}' is already taken.`);
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: userId },
                data: { employeeId: newUsername },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SalesRepUsername',
                    entityId: rep.id,
                    oldValues: { username: currentUser.employeeId },
                    newValues: { username: newUsername },
                },
            });
        });
        return { username: newUsername };
    }
    async changePassword(userId, currentPassword, newPassword, confirmPassword) {
        const rep = await this.resolveRep(userId);
        if (!currentPassword || !newPassword || !confirmPassword) {
            throw new common_1.BadRequestException('All password fields are required.');
        }
        if (newPassword !== confirmPassword) {
            throw new common_1.BadRequestException('New password and confirmation do not match.');
        }
        if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
            throw new common_1.BadRequestException('New password must be at least 8 characters and include at least one letter and one number.');
        }
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, passwordHash: true },
        });
        if (!user) {
            throw new common_1.ForbiddenException('User account not found.');
        }
        const valid = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!valid) {
            throw new common_1.BadRequestException('Current password is incorrect.');
        }
        if (currentPassword === newPassword) {
            throw new common_1.BadRequestException('New password must be different from your current password.');
        }
        const newHash = await bcrypt.hash(newPassword, 12);
        await this.prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: userId },
                data: { passwordHash: newHash },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SalesRepPassword',
                    entityId: rep.id,
                    newValues: { passwordChanged: true },
                },
            });
        });
        return { changed: true };
    }
    async updateProfile(userId, dto) {
        const rep = await this.resolveRep(userId);
        const updated = await this.prisma.$transaction(async (tx) => {
            const u = await tx.salesRepresentative.update({
                where: { id: rep.id },
                data: {
                    ...(dto.phone !== undefined && dto.phone.trim() && { phone: dto.phone.trim() }),
                    ...(dto.additionalContact !== undefined && {
                        additionalContact: dto.additionalContact.trim() || null,
                    }),
                    ...(dto.address !== undefined && { address: dto.address.trim() || null }),
                },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SalesRepProfileSelf',
                    entityId: rep.id,
                    oldValues: { phone: rep.phone, additionalContact: rep.additionalContact, address: rep.address },
                    newValues: { phone: u.phone, additionalContact: u.additionalContact, address: u.address },
                },
            });
            return u;
        });
        return this.getProfile(userId);
    }
    async getIdDocumentFile(userId) {
        const rep = await this.resolveRep(userId);
        if (!rep.idDocumentPath) {
            throw new common_1.NotFoundException('No identification document on file.');
        }
        const safeFileName = path.basename(rep.idDocumentPath);
        const fullPath = path.join(sales_representatives_service_1.SALES_REP_UPLOAD_DIR, safeFileName);
        if (!fs.existsSync(fullPath)) {
            throw new common_1.NotFoundException('Identification document file not found.');
        }
        return {
            fullPath,
            fileName: rep.idDocumentName || `${rep.repCode}-id-document`,
            mimeType: rep.idDocumentMime || 'application/octet-stream',
        };
    }
};
exports.SalesRepPortalService = SalesRepPortalService;
exports.SalesRepPortalService = SalesRepPortalService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        sales_commissions_service_1.SalesCommissionsService])
], SalesRepPortalService);
//# sourceMappingURL=sales-rep-portal.service.js.map