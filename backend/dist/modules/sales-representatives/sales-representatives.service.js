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
exports.SalesRepresentativesService = exports.MAX_ID_FILE_SIZE_BYTES = exports.ALLOWED_ID_MIMES = exports.SALES_REP_UPLOAD_DIR = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const client_1 = require("@prisma/client");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const bcrypt = require("bcrypt");
const fs = require("fs");
const path = require("path");
const commission_constants_1 = require("../sales-commissions/commission.constants");
exports.SALES_REP_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'sales-reps');
exports.ALLOWED_ID_MIMES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
]);
exports.MAX_ID_FILE_SIZE_BYTES = 5 * 1024 * 1024;
let SalesRepresentativesService = class SalesRepresentativesService {
    constructor(prisma) {
        this.prisma = prisma;
        if (!fs.existsSync(exports.SALES_REP_UPLOAD_DIR)) {
            fs.mkdirSync(exports.SALES_REP_UPLOAD_DIR, { recursive: true });
        }
    }
    async generateNextRepCode(tx) {
        const allReps = await tx.salesRepresentative.findMany({
            select: { repCode: true },
        });
        let maxNum = 0;
        for (const r of allReps) {
            const m = r.repCode.match(/^SR-(\d+)$/i);
            if (m) {
                const num = parseInt(m[1], 10);
                if (num > maxNum)
                    maxNum = num;
            }
        }
        let nextNum = maxNum + 1;
        let code = `SR-${String(nextNum).padStart(3, '0')}`;
        while (await tx.salesRepresentative.findUnique({ where: { repCode: code } })) {
            nextNum++;
            code = `SR-${String(nextNum).padStart(3, '0')}`;
        }
        return code;
    }
    async create(dto, createdById, file) {
        if (dto.password !== dto.confirmPassword) {
            throw new common_1.BadRequestException('Password and confirmation password do not match.');
        }
        if (!/[A-Za-z]/.test(dto.password) || !/\d/.test(dto.password)) {
            throw new common_1.BadRequestException('Password must be at least 8 characters and include at least one letter and one number.');
        }
        const username = dto.username.trim().toLowerCase();
        const existingPhone = await this.prisma.salesRepresentative.findFirst({
            where: { phone: dto.phone },
            select: { id: true, repCode: true, fullName: true },
        });
        if (existingPhone) {
            throw new common_1.ConflictException(`A sales representative with phone '${dto.phone}' already exists (${existingPhone.repCode} - ${existingPhone.fullName}).`);
        }
        const existingUser = await this.prisma.user.findFirst({
            where: {
                OR: [
                    { employeeId: { equals: username, mode: 'insensitive' } },
                    { email: { equals: username, mode: 'insensitive' } },
                ],
            },
            select: { id: true },
        });
        if (existingUser) {
            throw new common_1.ConflictException(`Username '${username}' is already taken. Please choose another username.`);
        }
        let syntheticEmail = `${username}@salesrep.flavorcoffee.local`;
        const emailConflict = await this.prisma.user.findUnique({
            where: { email: syntheticEmail },
            select: { id: true },
        });
        if (emailConflict) {
            syntheticEmail = `${username}.${Date.now()}@salesrep.flavorcoffee.local`;
        }
        const passwordHash = await bcrypt.hash(dto.password, 12);
        const rep = await this.prisma.$transaction(async (tx) => {
            const repCode = await this.generateNextRepCode(tx);
            const createdUser = await tx.user.create({
                data: {
                    employeeId: username,
                    name: dto.fullName,
                    email: syntheticEmail,
                    phone: dto.phone,
                    passwordHash,
                    role: client_1.UserRole.SALES_REP,
                    status: client_1.UserStatus.ACTIVE,
                    department: 'Sales',
                },
            });
            const created = await tx.salesRepresentative.create({
                data: {
                    repCode,
                    fullName: dto.fullName,
                    phone: dto.phone,
                    additionalContact: dto.additionalContact || null,
                    address: dto.address || null,
                    notes: dto.notes || null,
                    idDocumentPath: file ? file.filename : null,
                    idDocumentName: file ? file.originalname : null,
                    idDocumentMime: file ? file.mimetype : null,
                    status: client_1.UserStatus.ACTIVE,
                    createdById,
                    userId: createdUser.id,
                },
                include: {
                    user: { select: { id: true, employeeId: true, status: true } },
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: createdById,
                    action: 'CREATE',
                    entityType: 'SalesRepresentative',
                    entityId: created.id,
                    newValues: {
                        repCode: created.repCode,
                        fullName: created.fullName,
                        phone: created.phone,
                        username: createdUser.employeeId,
                        role: client_1.UserRole.SALES_REP,
                        status: created.status,
                        hasIdDocument: Boolean(file),
                    },
                },
            });
            return created;
        }, {
            isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable,
            maxWait: 15000,
            timeout: 30000,
        });
        return this.sanitizeRep(rep);
    }
    async verifyByCode(repCode) {
        const normalized = (repCode || '').trim().toUpperCase();
        if (!normalized) {
            throw new common_1.BadRequestException('Sales Representative ID is required.');
        }
        const rep = await this.prisma.salesRepresentative.findUnique({
            where: { repCode: normalized },
            select: {
                id: true,
                repCode: true,
                fullName: true,
                status: true,
            },
        });
        if (!rep) {
            throw new common_1.NotFoundException(`Sales Representative ID '${normalized}' was not found.`);
        }
        if (rep.status !== client_1.UserStatus.ACTIVE) {
            throw new common_1.BadRequestException(`Sales Representative '${normalized}' is currently inactive and cannot be used for new registrations.`);
        }
        return {
            id: rep.id,
            repCode: rep.repCode,
            fullName: rep.fullName,
            status: rep.status,
        };
    }
    async findAll(query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {
            ...(query.status && { status: query.status }),
            ...(query.search?.trim() && {
                OR: [
                    { repCode: { contains: query.search.trim(), mode: 'insensitive' } },
                    { fullName: { contains: query.search.trim(), mode: 'insensitive' } },
                    { phone: { contains: query.search.trim(), mode: 'insensitive' } },
                ],
            }),
        };
        const allowedSort = new Set(['repCode', 'fullName', 'registeredAt', 'createdAt', 'status']);
        const sortBy = allowedSort.has(query.sortBy || '') ? query.sortBy : 'createdAt';
        const sortOrder = query.order === 'asc' ? 'asc' : 'desc';
        const [reps, total] = await Promise.all([
            this.prisma.salesRepresentative.findMany({
                where,
                skip,
                take: limit,
                orderBy: { [sortBy]: sortOrder },
                include: {
                    user: { select: { id: true, employeeId: true, status: true } },
                    _count: { select: { customers: true } },
                },
            }),
            this.prisma.salesRepresentative.count({ where }),
        ]);
        const repIds = reps.map((r) => r.id);
        const [commissionGroups, customerRows] = await Promise.all([
            repIds.length > 0
                ? this.prisma.salesCommission.groupBy({
                    by: ['salesRepresentativeId'],
                    where: {
                        salesRepresentativeId: { in: repIds },
                        status: { not: client_1.CommissionStatus.REVERSED },
                    },
                    _sum: {
                        commissionAmount: true,
                        paidAmount: true,
                        outstandingAmount: true,
                        paymentAmount: true,
                    },
                })
                : [],
            repIds.length > 0
                ? this.prisma.customer.findMany({
                    where: { salesRepresentativeId: { in: repIds } },
                    select: {
                        salesRepresentativeId: true,
                        orders: {
                            where: { status: { notIn: ['CANCELLED', 'REJECTED'] } },
                            select: { totalAmount: true },
                        },
                    },
                })
                : [],
        ]);
        const commByRep = new Map(commissionGroups.map((g) => [g.salesRepresentativeId, g._sum]));
        const salesByRep = new Map();
        for (const c of customerRows) {
            if (!c.salesRepresentativeId)
                continue;
            const sum = c.orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
            salesByRep.set(c.salesRepresentativeId, (0, commission_constants_1.roundCurrency)((salesByRep.get(c.salesRepresentativeId) || 0) + sum));
        }
        const data = reps.map((r) => {
            const cSum = commByRep.get(r.id);
            return {
                ...this.sanitizeRep(r),
                customerCount: r._count.customers,
                totalAttributedSales: salesByRep.get(r.id) || 0,
                totalPaymentsCollected: (0, commission_constants_1.roundCurrency)(Number(cSum?.paymentAmount || 0)),
                commissionEarned: (0, commission_constants_1.roundCurrency)(Number(cSum?.commissionAmount || 0)),
                commissionPaid: (0, commission_constants_1.roundCurrency)(Number(cSum?.paidAmount || 0)),
                outstandingCommission: (0, commission_constants_1.roundCurrency)(Number(cSum?.outstandingAmount || 0)),
            };
        });
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findOne(id) {
        const rep = await this.prisma.salesRepresentative.findUnique({
            where: { id },
            include: {
                created_by: { select: { id: true, name: true, email: true } },
                user: { select: { id: true, employeeId: true, status: true } },
                customers: {
                    orderBy: { createdAt: 'desc' },
                    include: {
                        orders: {
                            where: { status: { notIn: ['CANCELLED', 'REJECTED'] } },
                            select: { id: true, orderNo: true, totalAmount: true, createdAt: true, status: true },
                            orderBy: { createdAt: 'desc' },
                        },
                        payment_transactions: {
                            select: { id: true, amount: true, paymentDate: true },
                            orderBy: { paymentDate: 'desc' },
                        },
                    },
                },
                commissions: {
                    where: { status: { not: client_1.CommissionStatus.REVERSED } },
                    orderBy: { paymentDate: 'desc' },
                },
                commission_payments: {
                    orderBy: { paymentDate: 'desc' },
                    include: {
                        recorded_by: { select: { id: true, name: true } },
                        allocations: {
                            include: {
                                sales_commission: { select: { id: true, commissionNo: true } },
                            },
                        },
                    },
                },
            },
        });
        if (!rep) {
            throw new common_1.NotFoundException(`Sales representative '${id}' not found.`);
        }
        const totalCustomersReferred = rep.customers.length;
        const activeCustomers = rep.customers.filter((c) => c.isActive).length;
        const inactiveCustomers = totalCustomersReferred - activeCustomers;
        const customersWithPurchases = rep.customers.filter((c) => c.orders.length > 0).length;
        let totalOrders = 0;
        let totalAttributedSales = 0;
        let totalPaymentsCollected = 0;
        const customerPortfolio = rep.customers.map((c) => {
            const orderCount = c.orders.length;
            const custSales = (0, commission_constants_1.roundCurrency)(c.orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0));
            const custPaid = (0, commission_constants_1.roundCurrency)(c.payment_transactions.reduce((s, p) => s + Number(p.amount || 0), 0));
            totalOrders += orderCount;
            totalAttributedSales = (0, commission_constants_1.roundCurrency)(totalAttributedSales + custSales);
            totalPaymentsCollected = (0, commission_constants_1.roundCurrency)(totalPaymentsCollected + custPaid);
            const lastOrder = c.orders[0];
            const lastPay = c.payment_transactions[0];
            const lastActivity = lastOrder && lastPay
                ? new Date(lastOrder.createdAt) > new Date(lastPay.paymentDate)
                    ? lastOrder.createdAt
                    : lastPay.paymentDate
                : lastOrder?.createdAt || lastPay?.paymentDate || null;
            return {
                id: c.id,
                customerId: c.customerId,
                name: c.name,
                businessType: c.businessType,
                phone: c.phone,
                city: c.city,
                isActive: c.isActive,
                registrationDate: c.createdAt,
                orderCount,
                totalSales: custSales,
                totalPaymentsCollected: custPaid,
                lastOrderNo: lastOrder?.orderNo || null,
                lastActivityDate: lastActivity,
            };
        });
        const totalCommissionEarned = (0, commission_constants_1.roundCurrency)(rep.commissions.reduce((s, c) => s + Number(c.commissionAmount), 0));
        const commissionPaid = (0, commission_constants_1.roundCurrency)(rep.commissions.reduce((s, c) => s + Number(c.paidAmount), 0));
        const outstandingCommission = (0, commission_constants_1.roundCurrency)(rep.commissions.reduce((s, c) => s + Number(c.outstandingAmount), 0));
        const monthBuckets = new Map();
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthBuckets.set(key, {
                month: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
                customersAcquired: 0,
                attributedRevenue: 0,
                paymentsCollected: 0,
                commissionEarned: 0,
            });
        }
        const toMonthKey = (dt) => {
            const d = new Date(dt);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        };
        for (const c of rep.customers) {
            const k = toMonthKey(c.createdAt);
            const b = monthBuckets.get(k);
            if (b)
                b.customersAcquired += 1;
            for (const o of c.orders) {
                const ok = toMonthKey(o.createdAt);
                const ob = monthBuckets.get(ok);
                if (ob)
                    ob.attributedRevenue = (0, commission_constants_1.roundCurrency)(ob.attributedRevenue + Number(o.totalAmount || 0));
            }
            for (const p of c.payment_transactions) {
                const pk = toMonthKey(p.paymentDate);
                const pb = monthBuckets.get(pk);
                if (pb)
                    pb.paymentsCollected = (0, commission_constants_1.roundCurrency)(pb.paymentsCollected + Number(p.amount || 0));
            }
        }
        for (const comm of rep.commissions) {
            const ck = toMonthKey(comm.paymentDate);
            const cb = monthBuckets.get(ck);
            if (cb)
                cb.commissionEarned = (0, commission_constants_1.roundCurrency)(cb.commissionEarned + Number(comm.commissionAmount));
        }
        return {
            ...this.sanitizeRep(rep),
            created_by: rep.created_by,
            performance: {
                totalCustomersReferred,
                activeCustomers,
                inactiveCustomers,
                customersWithPurchases,
                totalOrders,
                totalAttributedSales,
                totalPaymentsCollected,
                totalCommissionEarned,
                commissionPaid,
                outstandingCommission,
            },
            customerPortfolio,
            monthlyTrends: Array.from(monthBuckets.values()),
            paymentHistory: rep.commission_payments.map((p) => ({
                ...p,
                totalAmount: Number(p.totalAmount),
                allocations: p.allocations.map((a) => ({
                    ...a,
                    allocatedAmount: Number(a.allocatedAmount),
                })),
            })),
        };
    }
    async update(id, dto, userId) {
        const existing = await this.prisma.salesRepresentative.findUnique({ where: { id } });
        if (!existing) {
            throw new common_1.NotFoundException(`Sales representative '${id}' not found.`);
        }
        if (dto.phone && dto.phone !== existing.phone) {
            const dup = await this.prisma.salesRepresentative.findFirst({
                where: { phone: dto.phone, id: { not: id } },
            });
            if (dup) {
                throw new common_1.ConflictException(`Phone '${dto.phone}' is already assigned to ${dup.repCode}.`);
            }
        }
        const updated = await this.prisma.$transaction(async (tx) => {
            const u = await tx.salesRepresentative.update({
                where: { id },
                data: {
                    ...(dto.fullName !== undefined && { fullName: dto.fullName }),
                    ...(dto.phone !== undefined && { phone: dto.phone }),
                    ...(dto.additionalContact !== undefined && { additionalContact: dto.additionalContact }),
                    ...(dto.address !== undefined && { address: dto.address }),
                    ...(dto.notes !== undefined && { notes: dto.notes }),
                },
                include: {
                    user: { select: { id: true, employeeId: true, status: true } },
                },
            });
            if (existing.userId && (dto.fullName !== undefined || dto.phone !== undefined)) {
                await tx.user.update({
                    where: { id: existing.userId },
                    data: {
                        ...(dto.fullName !== undefined && { name: dto.fullName }),
                        ...(dto.phone !== undefined && { phone: dto.phone }),
                    },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SalesRepresentative',
                    entityId: id,
                    oldValues: {
                        fullName: existing.fullName,
                        phone: existing.phone,
                        address: existing.address,
                    },
                    newValues: {
                        fullName: u.fullName,
                        phone: u.phone,
                        address: u.address,
                    },
                },
            });
            return u;
        });
        return this.sanitizeRep(updated);
    }
    async updateStatus(id, status, userId, reason) {
        const existing = await this.prisma.salesRepresentative.findUnique({ where: { id } });
        if (!existing) {
            throw new common_1.NotFoundException(`Sales representative '${id}' not found.`);
        }
        const targetStatus = status === 'ACTIVE' ? client_1.UserStatus.ACTIVE : client_1.UserStatus.INACTIVE;
        const updated = await this.prisma.$transaction(async (tx) => {
            const u = await tx.salesRepresentative.update({
                where: { id },
                data: { status: targetStatus },
                include: {
                    user: { select: { id: true, employeeId: true, status: true } },
                },
            });
            if (existing.userId) {
                await tx.user.update({
                    where: { id: existing.userId },
                    data: { status: targetStatus },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SalesRepresentative',
                    entityId: id,
                    oldValues: { status: existing.status },
                    newValues: { status: targetStatus, reason: reason || null },
                },
            });
            return u;
        });
        return this.sanitizeRep(updated);
    }
    async attachIdDocument(id, file, userId) {
        const existing = await this.prisma.salesRepresentative.findUnique({ where: { id } });
        if (!existing) {
            if (file?.path && fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }
            throw new common_1.NotFoundException(`Sales representative '${id}' not found.`);
        }
        if (existing.idDocumentPath) {
            const oldFullPath = path.join(exports.SALES_REP_UPLOAD_DIR, path.basename(existing.idDocumentPath));
            if (fs.existsSync(oldFullPath)) {
                try {
                    fs.unlinkSync(oldFullPath);
                }
                catch {
                }
            }
        }
        const updated = await this.prisma.$transaction(async (tx) => {
            const u = await tx.salesRepresentative.update({
                where: { id },
                data: {
                    idDocumentPath: file.filename,
                    idDocumentName: file.originalname,
                    idDocumentMime: file.mimetype,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: 'UPDATE',
                    entityType: 'SalesRepresentative',
                    entityId: id,
                    newValues: {
                        idDocumentUpdated: true,
                        idDocumentName: file.originalname,
                        idDocumentMime: file.mimetype,
                    },
                },
            });
            return u;
        });
        return this.sanitizeRep(updated);
    }
    async getIdDocumentFile(id) {
        const rep = await this.prisma.salesRepresentative.findUnique({
            where: { id },
            select: {
                id: true,
                repCode: true,
                idDocumentPath: true,
                idDocumentName: true,
                idDocumentMime: true,
            },
        });
        if (!rep) {
            throw new common_1.NotFoundException(`Sales representative '${id}' not found.`);
        }
        if (!rep.idDocumentPath) {
            throw new common_1.NotFoundException('No identification document has been uploaded for this representative.');
        }
        const safeFileName = path.basename(rep.idDocumentPath);
        const fullPath = path.join(exports.SALES_REP_UPLOAD_DIR, safeFileName);
        if (!fs.existsSync(fullPath)) {
            throw new common_1.NotFoundException('Identification document file not found on storage.');
        }
        return {
            fullPath,
            fileName: rep.idDocumentName || `${rep.repCode}-id-document`,
            mimeType: rep.idDocumentMime || 'application/octet-stream',
        };
    }
    async correctCustomerAttribution(customerId, dto, managerUserId) {
        const customer = await this.prisma.customer.findUnique({
            where: { id: customerId },
            select: { id: true, customerId: true, name: true, salesRepresentativeId: true },
        });
        if (!customer) {
            throw new common_1.NotFoundException(`Customer '${customerId}' not found.`);
        }
        const nextRepId = dto.salesRepresentativeId || null;
        if (nextRepId) {
            const rep = await this.prisma.salesRepresentative.findUnique({
                where: { id: nextRepId },
                select: { id: true, repCode: true, fullName: true, status: true },
            });
            if (!rep) {
                throw new common_1.NotFoundException(`Sales representative '${nextRepId}' not found.`);
            }
        }
        return this.prisma.$transaction(async (tx) => {
            const updated = await tx.customer.update({
                where: { id: customerId },
                data: { salesRepresentativeId: nextRepId },
                include: {
                    sales_representative: {
                        select: { id: true, repCode: true, fullName: true, status: true },
                    },
                },
            });
            await tx.customerAttributionAudit.create({
                data: {
                    customerId,
                    previousSalesRepId: customer.salesRepresentativeId,
                    newSalesRepId: nextRepId,
                    reason: dto.reason,
                    correctedById: managerUserId,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerUserId,
                    action: 'UPDATE',
                    entityType: 'CustomerAttribution',
                    entityId: customerId,
                    oldValues: { salesRepresentativeId: customer.salesRepresentativeId },
                    newValues: { salesRepresentativeId: nextRepId, reason: dto.reason },
                },
            });
            return updated;
        });
    }
    sanitizeRep(rep) {
        return {
            id: rep.id,
            repCode: rep.repCode,
            fullName: rep.fullName,
            phone: rep.phone,
            additionalContact: rep.additionalContact,
            address: rep.address,
            notes: rep.notes,
            username: rep.user?.employeeId || null,
            accountStatus: rep.user?.status || null,
            hasIdDocument: Boolean(rep.idDocumentPath),
            idDocumentName: rep.idDocumentName,
            idDocumentMime: rep.idDocumentMime,
            status: rep.status,
            registeredAt: rep.registeredAt,
            createdAt: rep.createdAt,
            updatedAt: rep.updatedAt,
        };
    }
};
exports.SalesRepresentativesService = SalesRepresentativesService;
exports.SalesRepresentativesService = SalesRepresentativesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SalesRepresentativesService);
//# sourceMappingURL=sales-representatives.service.js.map