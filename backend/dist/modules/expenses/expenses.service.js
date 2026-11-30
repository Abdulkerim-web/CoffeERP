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
exports.ExpensesService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
let ExpensesService = class ExpensesService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async getCategories() {
        const cats = await this.prisma.expenseCategory.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
        if (cats.length === 0) {
            const defaults = ['Rent', 'Utilities', 'Transport', 'Maintenance', 'Supplies', 'Equipment', 'Salaries', 'Marketing', 'Professional Services', 'Other'];
            await this.prisma.expenseCategory.createMany({ data: defaults.map((name) => ({ name })), skipDuplicates: true });
            return this.prisma.expenseCategory.findMany({ orderBy: { name: 'asc' } });
        }
        return cats;
    }
    async create(dto, submittedById) {
        const category = await this.prisma.expenseCategory.findUnique({ where: { id: dto.categoryId } });
        if (!category || !category.isActive) {
            throw new common_1.BadRequestException('Selected expense category is invalid.');
        }
        if (dto.bankAccountId) {
            const bank = await this.prisma.bankAccount.findUnique({ where: { id: dto.bankAccountId } });
            if (!bank || !bank.isActive) {
                throw new common_1.BadRequestException('Selected company bank account is invalid or inactive.');
            }
        }
        const created = await this.prisma.$transaction(async (tx) => {
            const count = await tx.expenseRecord.count();
            let seq = count + 1;
            const yr = new Date().getFullYear();
            let expenseNo = `EXP-${yr}-${String(seq).padStart(4, '0')}`;
            while (await tx.expenseRecord.findUnique({ where: { expenseNo } })) {
                seq++;
                expenseNo = `EXP-${yr}-${String(seq).padStart(4, '0')}`;
            }
            const exp = await tx.expenseRecord.create({
                data: {
                    expenseNo,
                    submittedById,
                    categoryId: dto.categoryId,
                    description: dto.description.trim(),
                    amount: Number(dto.amount),
                    currency: dto.currency || 'ETB',
                    expenseDate: new Date(dto.expenseDate),
                    paymentMethod: dto.paymentMethod || 'BANK_TRANSFER',
                    bankAccountId: dto.bankAccountId || null,
                    bankTxRef: dto.bankTxRef?.trim() || null,
                    receiptUrl: dto.receiptUrl || null,
                    notes: dto.notes?.trim() || null,
                    status: 'PENDING',
                },
                include: {
                    expense_categories: true,
                    bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
                    users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: submittedById,
                    action: 'CREATE',
                    entityType: 'ExpenseRecord',
                    entityId: exp.id,
                    entityNo: exp.expenseNo,
                    newValues: {
                        category: exp.expense_categories.name,
                        amount: exp.amount,
                        status: 'PENDING',
                    },
                },
            });
            return exp;
        }, { maxWait: 15000, timeout: 30000 });
        await this.notificationsService?.notifyManagersActionRequired({
            type: 'APPROVAL',
            category: 'FINANCE',
            dedupeKey: `expense-approval-${created.id}`,
            title: `Expense Approval Required — ${created.expenseNo}`,
            message: `${created.users_expense_records_submittedByIdTousers?.name || 'Accountant'} submitted ${created.expenseNo} (${created.expense_categories?.name || 'Expense'}: ${created.description}) for ETB ${Number(created.amount).toLocaleString()}.`,
            entityType: 'ExpenseRecord',
            entityId: created.id,
        });
        return created;
    }
    async findAll(query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.expenseRecord.findMany({
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    expense_categories: true,
                    bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
                    users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
                    users_expense_records_approvedByIdTousers: { select: { id: true, name: true } },
                },
            }),
            this.prisma.expenseRecord.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async approve(id, approvedById) {
        const updated = await this.prisma.$transaction(async (tx) => {
            const exp = await tx.expenseRecord.findUnique({
                where: { id },
                include: { expense_categories: true },
            });
            if (!exp)
                throw new common_1.NotFoundException('Expense not found.');
            if (exp.submittedById === approvedById) {
                throw new common_1.ForbiddenException('You cannot approve an expense you submitted.');
            }
            if (exp.status !== 'PENDING') {
                throw new common_1.BadRequestException(`Expense ${exp.expenseNo} has already been ${exp.status.toLowerCase()}.`);
            }
            const claim = await tx.expenseRecord.updateMany({
                where: { id, status: 'PENDING' },
                data: { status: 'APPROVED', approvedById, approvedAt: new Date(), rejectionReason: null },
            });
            if (claim.count === 0) {
                throw new common_1.ConflictException('Expense has already been actioned.');
            }
            await tx.auditLog.create({
                data: {
                    userId: approvedById,
                    action: 'APPROVE',
                    entityType: 'ExpenseRecord',
                    entityId: exp.id,
                    entityNo: exp.expenseNo,
                    oldValues: { status: 'PENDING' },
                    newValues: { status: 'APPROVED' },
                },
            });
            await this.notificationsService?.resolveActionableNotifications('ExpenseRecord', exp.id, tx);
            await tx.notification.create({
                data: {
                    userId: exp.submittedById,
                    type: client_1.NotificationType.APPROVAL,
                    title: `Expense Approved — ${exp.expenseNo}`,
                    message: `Your expense ${exp.expenseNo} (${exp.expense_categories?.name || 'Expense'} · ETB ${Number(exp.amount).toLocaleString()}) was approved by Manager and is ready for disbursement.`,
                    entityType: 'ExpenseRecord',
                    entityId: exp.id,
                },
            });
            return tx.expenseRecord.findUnique({
                where: { id },
                include: {
                    expense_categories: true,
                    bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
                    users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
                    users_expense_records_approvedByIdTousers: { select: { id: true, name: true } },
                },
            });
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
        return updated;
    }
    async reject(id, approvedById, reason) {
        if (!reason || reason.trim().length < 5) {
            throw new common_1.BadRequestException('A rejection reason (at least 5 characters) is mandatory.');
        }
        return this.prisma.$transaction(async (tx) => {
            const exp = await tx.expenseRecord.findUnique({
                where: { id },
                include: { expense_categories: true },
            });
            if (!exp)
                throw new common_1.NotFoundException('Expense not found.');
            if (exp.submittedById === approvedById) {
                throw new common_1.ForbiddenException('You cannot reject an expense you submitted.');
            }
            if (exp.status !== 'PENDING') {
                throw new common_1.BadRequestException(`Expense ${exp.expenseNo} has already been ${exp.status.toLowerCase()}.`);
            }
            const claim = await tx.expenseRecord.updateMany({
                where: { id, status: 'PENDING' },
                data: {
                    status: 'REJECTED',
                    approvedById,
                    approvedAt: new Date(),
                    rejectionReason: reason.trim(),
                },
            });
            if (claim.count === 0) {
                throw new common_1.ConflictException('Expense has already been actioned.');
            }
            await tx.auditLog.create({
                data: {
                    userId: approvedById,
                    action: 'REJECT',
                    entityType: 'ExpenseRecord',
                    entityId: exp.id,
                    entityNo: exp.expenseNo,
                    oldValues: { status: 'PENDING' },
                    newValues: { status: 'REJECTED', reason: reason.trim() },
                },
            });
            await this.notificationsService?.resolveActionableNotifications('ExpenseRecord', exp.id, tx);
            await tx.notification.create({
                data: {
                    userId: exp.submittedById,
                    type: client_1.NotificationType.APPROVAL,
                    title: `Expense Rejected — ${exp.expenseNo}`,
                    message: `Your expense ${exp.expenseNo} (ETB ${Number(exp.amount).toLocaleString()}) was rejected: ${reason.trim()}`,
                    entityType: 'ExpenseRecord',
                    entityId: exp.id,
                },
            });
            return tx.expenseRecord.findUnique({
                where: { id },
                include: {
                    expense_categories: true,
                    bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
                    users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
                    users_expense_records_approvedByIdTousers: { select: { id: true, name: true } },
                },
            });
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async resubmit(id, dto, accountantId) {
        const existing = await this.prisma.expenseRecord.findUnique({
            where: { id },
            include: { users_expense_records_submittedByIdTousers: { select: { name: true } } },
        });
        if (!existing)
            throw new common_1.NotFoundException('Expense not found.');
        if (existing.submittedById !== accountantId) {
            throw new common_1.ForbiddenException('You can only correct and resubmit expenses you registered.');
        }
        if (existing.status !== 'REJECTED') {
            throw new common_1.BadRequestException('Only rejected expenses can be corrected and resubmitted.');
        }
        const updated = await this.prisma.$transaction(async (tx) => {
            const exp = await tx.expenseRecord.update({
                where: { id },
                data: {
                    categoryId: dto.categoryId,
                    description: dto.description.trim(),
                    amount: Number(dto.amount),
                    currency: dto.currency || existing.currency,
                    expenseDate: new Date(dto.expenseDate),
                    paymentMethod: dto.paymentMethod || existing.paymentMethod,
                    bankAccountId: dto.bankAccountId || null,
                    bankTxRef: dto.bankTxRef?.trim() || null,
                    ...(dto.receiptUrl ? { receiptUrl: dto.receiptUrl } : {}),
                    notes: dto.notes?.trim() || null,
                    status: 'PENDING',
                    approvedById: null,
                    approvedAt: null,
                    rejectionReason: null,
                },
                include: {
                    expense_categories: true,
                    bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
                    users_expense_records_submittedByIdTousers: { select: { id: true, name: true } },
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: accountantId,
                    action: 'UPDATE',
                    entityType: 'ExpenseRecord',
                    entityId: exp.id,
                    entityNo: exp.expenseNo,
                    oldValues: { status: 'REJECTED' },
                    newValues: { status: 'PENDING', amount: exp.amount },
                    notes: 'Corrected and resubmitted by Accountant',
                },
            });
            return exp;
        }, { maxWait: 15000, timeout: 30000 });
        await this.notificationsService?.notifyManagersActionRequired({
            type: 'APPROVAL',
            category: 'FINANCE',
            dedupeKey: `expense-approval-${updated.id}`,
            title: `Expense Resubmitted for Approval — ${updated.expenseNo}`,
            message: `${updated.users_expense_records_submittedByIdTousers?.name || 'Accountant'} corrected and resubmitted ${updated.expenseNo} (${updated.expense_categories?.name || 'Expense'}) for ETB ${Number(updated.amount).toLocaleString()}.`,
            entityType: 'ExpenseRecord',
            entityId: updated.id,
        });
        return updated;
    }
    async markPaid(id, dto, userId) {
        return this.prisma.$transaction(async (tx) => {
            const exp = await tx.expenseRecord.findUnique({
                where: { id },
                include: { expense_categories: true },
            });
            if (!exp)
                throw new common_1.NotFoundException('Expense not found.');
            if (exp.status !== 'APPROVED')
                throw new common_1.BadRequestException('Expense must be approved before marking paid.');
            if (exp.paidAt)
                throw new common_1.BadRequestException('Expense is already marked as paid.');
            const claim = await tx.expenseRecord.updateMany({
                where: { id, status: 'APPROVED', paidAt: null },
                data: { paidAt: new Date() },
            });
            if (claim.count === 0) {
                throw new common_1.ConflictException('Expense payment was already processed.');
            }
            const targetBankId = dto?.bankAccountId || exp.bankAccountId || undefined;
            let bankTxId = null;
            if (targetBankId) {
                const bankAccount = await tx.bankAccount.findUnique({ where: { id: targetBankId } });
                if (!bankAccount || !bankAccount.isActive) {
                    throw new common_1.BadRequestException('Selected bank account is invalid or inactive.');
                }
                const debited = await tx.bankAccount.updateMany({
                    where: { id: targetBankId, isActive: true, balance: { gte: exp.amount } },
                    data: { balance: { decrement: exp.amount } },
                });
                if (debited.count === 0) {
                    throw new common_1.BadRequestException(`Insufficient funds in bank account ${bankAccount.accountName}. Available: ETB ${bankAccount.balance.toLocaleString()}, Required: ETB ${exp.amount.toLocaleString()}.`);
                }
                const updatedBank = await tx.bankAccount.findUnique({ where: { id: targetBankId } });
                const newBalance = Number((updatedBank?.balance ?? 0).toFixed(2));
                const countTx = await tx.bankTransaction.count();
                const currentYear = new Date().getFullYear();
                let nextTxNum = countTx + 1;
                let transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
                while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
                    nextTxNum++;
                    transactionNo = `BTX-${currentYear}-${String(nextTxNum).padStart(4, '0')}`;
                }
                const bankTx = await tx.bankTransaction.create({
                    data: {
                        transactionNo,
                        bankAccountId: targetBankId,
                        type: 'WITHDRAWAL',
                        amount: exp.amount,
                        balanceAfter: newBalance,
                        description: `Expense payout: ${exp.description} (${exp.expense_categories.name})`,
                        reference: dto?.reference || exp.bankTxRef || exp.expenseNo,
                        transactionDate: new Date(),
                        recordedById: userId || exp.submittedById,
                    },
                });
                bankTxId = bankTx.id;
            }
            await tx.auditLog.create({
                data: {
                    userId: userId || exp.submittedById,
                    action: 'UPDATE',
                    entityType: 'ExpenseDisbursement',
                    entityId: exp.id,
                    entityNo: exp.expenseNo,
                    newValues: { paidAt: new Date(), bankAccountId: targetBankId || null, bankTxId },
                },
            });
            return tx.expenseRecord.update({
                where: { id },
                data: {
                    bankAccountId: targetBankId || null,
                    paymentMethod: dto?.paymentMethod || exp.paymentMethod || 'BANK_TRANSFER',
                    bankTxRef: bankTxId || dto?.reference || exp.bankTxRef || null,
                },
                include: {
                    expense_categories: true,
                    bank_accounts: { select: { id: true, bankName: true, accountName: true, accountNumber: true } },
                },
            });
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async getSummary(month, year) {
        const start = new Date(year, month - 1, 1);
        const end = new Date(year, month, 0, 23, 59, 59);
        const expenses = await this.prisma.expenseRecord.findMany({
            where: { expenseDate: { gte: start, lte: end }, status: 'APPROVED' },
            include: { expense_categories: { select: { name: true } } },
        });
        const byCategory = expenses.reduce((acc, e) => {
            const cat = e.expense_categories.name;
            acc[cat] = (acc[cat] ?? 0) + e.amount;
            return acc;
        }, {});
        return { total: expenses.reduce((s, e) => s + e.amount, 0), byCategory, count: expenses.length };
    }
};
exports.ExpensesService = ExpensesService;
exports.ExpensesService = ExpensesService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], ExpensesService);
//# sourceMappingURL=expenses.service.js.map