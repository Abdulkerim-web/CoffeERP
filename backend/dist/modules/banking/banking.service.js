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
exports.BankingService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_thresholds_config_1 = require("../notifications/notification-thresholds.config");
let BankingService = class BankingService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
    }
    async getAccounts() {
        return this.prisma.bankAccount.findMany({ where: { isActive: true }, orderBy: { bankName: 'asc' } });
    }
    async createAccount(data) {
        return this.prisma.bankAccount.create({ data });
    }
    async getTransactions(accountId, query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.max(1, Number(query.limit) || 20);
        const skip = (page - 1) * limit;
        const where = accountId ? { bankAccountId: accountId } : {};
        const [data, total] = await Promise.all([
            this.prisma.bankTransaction.findMany({
                where, skip, take: limit, orderBy: { transactionDate: 'desc' },
                include: { bank_accounts: { select: { bankName: true, accountName: true } } },
            }),
            this.prisma.bankTransaction.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async addTransaction(data, recordedById) {
        const amount = Number(data?.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new common_1.BadRequestException('Transaction amount must be greater than zero.');
        }
        const rawType = String(data?.type || '').toUpperCase();
        const isCredit = rawType === 'DEPOSIT' || rawType === 'CREDIT';
        const isDebit = rawType === 'WITHDRAWAL' || rawType === 'DEBIT';
        if (!isCredit && !isDebit) {
            throw new common_1.BadRequestException('Invalid transaction type. Use DEPOSIT/CREDIT or WITHDRAWAL/DEBIT.');
        }
        const canonicalType = isCredit ? 'DEPOSIT' : 'WITHDRAWAL';
        return this.prisma.$transaction(async (tx) => {
            const account = await tx.bankAccount.findUnique({ where: { id: data.bankAccountId } });
            if (!account || !account.isActive) {
                throw new common_1.NotFoundException('Active bank account not found.');
            }
            if (isCredit) {
                await tx.bankAccount.update({
                    where: { id: account.id },
                    data: { balance: { increment: amount } },
                });
            }
            else {
                const debited = await tx.bankAccount.updateMany({
                    where: { id: account.id, isActive: true, balance: { gte: amount } },
                    data: { balance: { decrement: amount } },
                });
                if (debited.count === 0) {
                    throw new common_1.BadRequestException('Insufficient balance in selected bank account.');
                }
            }
            const updatedAccount = await tx.bankAccount.findUnique({ where: { id: account.id } });
            const newBalance = Number((updatedAccount?.balance ?? 0).toFixed(2));
            const count = await tx.bankTransaction.count();
            const currentYear = new Date().getFullYear();
            let nextNum = count + 1;
            let transactionNo = `BTX-${currentYear}-${String(nextNum).padStart(4, '0')}`;
            while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
                nextNum++;
                transactionNo = `BTX-${currentYear}-${String(nextNum).padStart(4, '0')}`;
            }
            const txRecord = await tx.bankTransaction.create({
                data: {
                    transactionNo,
                    bankAccountId: account.id,
                    type: canonicalType,
                    amount,
                    balanceAfter: newBalance,
                    description: data.description ?? '',
                    reference: data.reference,
                    transactionDate: data.transactionDate ? new Date(data.transactionDate) : new Date(),
                    recordedById,
                },
            });
            const lowBankThreshold = notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.LOW_BANK_BALANCE_ETB;
            const largeTxThreshold = notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.SIGNIFICANT_BANK_TX_ETB;
            if (isCredit && newBalance >= lowBankThreshold && Number(account.balance) < lowBankThreshold) {
                await this.notificationsService?.resolveActionableNotifications('BankAccount', account.id, tx);
            }
            if (isDebit && newBalance < lowBankThreshold && Number(account.balance) >= lowBankThreshold) {
                await this.notificationsService?.notifyManagersEvent({
                    type: 'PAYMENT',
                    priority: 'HIGH',
                    actionRequired: true,
                    category: 'FINANCE',
                    dedupeKey: `low-bank-balance-${account.id}`,
                    title: `Low Bank Balance Alert — ${account.bankName}`,
                    message: `${account.bankName} (${account.accountName}) balance dropped to ETB ${newBalance.toLocaleString()} after withdrawal ${transactionNo}.`,
                    entityType: 'BankAccount',
                    entityId: account.id,
                }, tx);
            }
            else if (amount >= largeTxThreshold) {
                await this.notificationsService?.notifyManagersEvent({
                    type: 'PAYMENT',
                    priority: 'MEDIUM',
                    actionRequired: false,
                    category: 'FINANCE',
                    dedupeKey: `large-bank-tx-${txRecord.id}`,
                    title: `Significant Bank ${isCredit ? 'Deposit' : 'Withdrawal'} — ${transactionNo}`,
                    message: `${canonicalType} of ETB ${amount.toLocaleString()} recorded on ${account.bankName} (${account.accountName}). New balance: ETB ${newBalance.toLocaleString()}.`,
                    entityType: 'BankAccount',
                    entityId: account.id,
                }, tx);
            }
            return txRecord;
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
    }
    async getSummary() {
        const accounts = await this.prisma.bankAccount.findMany({ where: { isActive: true } });
        const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
        const recentTxns = await this.prisma.bankTransaction.findMany({
            take: 10, orderBy: { transactionDate: 'desc' },
            include: { bank_accounts: { select: { bankName: true } } },
        });
        return { totalBalance, totalAccounts: accounts.length, accounts, recentTransactions: recentTxns };
    }
};
exports.BankingService = BankingService;
exports.BankingService = BankingService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], BankingService);
//# sourceMappingURL=banking.service.js.map