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
exports.PaymentsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const client_1 = require("@prisma/client");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_thresholds_config_1 = require("../notifications/notification-thresholds.config");
const sales_commissions_service_1 = require("../sales-commissions/sales-commissions.service");
const email_service_1 = require("../email/email.service");
let PaymentsService = class PaymentsService {
    constructor(prisma, notificationsService, salesCommissionsService, emailService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.salesCommissionsService = salesCommissionsService;
        this.emailService = emailService;
    }
    async findAll(query) {
        const { search, customerId, status } = query;
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.max(1, Number(query.limit) || 20);
        const skip = (page - 1) * limit;
        const where = {
            ...(customerId && { customerId }),
            ...(status && { status }),
            ...(search && {
                OR: [
                    { invoiceNo: { contains: search, mode: 'insensitive' } },
                    { customers: { name: { contains: search, mode: 'insensitive' } } },
                    { orders: { orderNo: { contains: search, mode: 'insensitive' } } },
                ],
            }),
        };
        const [data, total] = await Promise.all([
            this.prisma.customerReceivable.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    customers: { select: { id: true, name: true, customerId: true, phone: true } },
                    orders: {
                        select: {
                            id: true,
                            orderNo: true,
                            deliveryDate: true,
                            subtotal: true,
                            taxAmount: true,
                            totalAmount: true,
                        },
                    },
                    payment_transactions: {
                        orderBy: { createdAt: 'desc' },
                        include: {
                            bank_accounts: { select: { id: true, accountName: true, bankName: true } },
                            users: { select: { id: true, name: true } },
                        },
                    },
                },
            }),
            this.prisma.customerReceivable.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findOne(id) {
        const receivable = await this.prisma.customerReceivable.findUnique({
            where: { id },
            include: {
                customers: true,
                orders: {
                    include: {
                        order_line_items: {
                            include: {
                                coffee_origins: true,
                                package_sizes: true,
                            },
                        },
                    },
                },
                payment_transactions: {
                    include: {
                        bank_accounts: true,
                        users: { select: { id: true, name: true, email: true } },
                    },
                },
            },
        });
        if (!receivable)
            throw new common_1.NotFoundException(`Customer invoice '${id}' not found.`);
        return receivable;
    }
    async recordPayment(receivableId, amount, method, reference, bankAccountId, recordedById) {
        if (!amount || amount <= 0) {
            throw new common_1.BadRequestException('Payment amount must be greater than zero.');
        }
        const receivable = await this.prisma.customerReceivable.findUnique({
            where: { id: receivableId },
            include: { customers: true },
        });
        if (!receivable)
            throw new common_1.NotFoundException(`Invoice '${receivableId}' not found.`);
        if (receivable.status === client_1.PaymentStatus.PAID) {
            throw new common_1.BadRequestException('Invoice is already fully settled and paid.');
        }
        if (amount > receivable.balance + 0.01) {
            throw new common_1.BadRequestException(`Payment amount (ETB ${amount.toLocaleString()}) exceeds outstanding balance (ETB ${receivable.balance.toLocaleString()}).`);
        }
        return this.prisma.$transaction(async (tx) => {
            let bankTxId = null;
            if (bankAccountId) {
                const bankAccount = await tx.bankAccount.findUnique({ where: { id: bankAccountId } });
                if (!bankAccount || !bankAccount.isActive) {
                    throw new common_1.BadRequestException('Selected company bank account is invalid or inactive.');
                }
                const newBalance = Number((bankAccount.balance + amount).toFixed(2));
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
                        bankAccountId,
                        type: 'DEPOSIT',
                        amount,
                        balanceAfter: newBalance,
                        description: `Customer payment: ${receivable.customers.name} (Invoice ${receivable.invoiceNo})`,
                        reference: reference || receivable.invoiceNo,
                        transactionDate: new Date(),
                        recordedById,
                    },
                });
                bankTxId = bankTx.id;
                await tx.bankAccount.update({
                    where: { id: bankAccountId },
                    data: { balance: newBalance },
                });
            }
            const currentYear = new Date().getFullYear();
            const countPay = await tx.paymentTransaction.count();
            let nextPayNum = countPay + 1;
            let paymentNo = `PAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
            while (await tx.paymentTransaction.findUnique({ where: { paymentNo } })) {
                nextPayNum++;
                paymentNo = `PAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
            }
            const newPaid = Number((receivable.paidAmount + amount).toFixed(2));
            const newBalance = Math.max(0, Number((receivable.totalAmount - newPaid).toFixed(2)));
            const newStatus = newBalance <= 0.01 ? client_1.PaymentStatus.PAID : client_1.PaymentStatus.PARTIAL;
            await tx.customerReceivable.update({
                where: { id: receivableId },
                data: {
                    paidAmount: newPaid,
                    balance: newBalance,
                    status: newStatus,
                },
            });
            const paymentTxn = await tx.paymentTransaction.create({
                data: {
                    paymentNo,
                    customerId: receivable.customerId,
                    receivableId,
                    amount,
                    method: method || 'BANK_TRANSFER',
                    reference: reference || null,
                    bankAccountId: bankAccountId || null,
                    recordedById,
                    notes: bankTxId ? `Credited via BankTx ${bankTxId}` : undefined,
                },
                include: {
                    customers: { select: { id: true, name: true } },
                    bank_accounts: { select: { id: true, accountName: true, bankName: true } },
                    users: { select: { id: true, name: true } },
                },
            });
            if (this.salesCommissionsService) {
                await this.salesCommissionsService.accrueCommissionForPaymentTx(tx, paymentTxn);
            }
            if (newStatus === client_1.PaymentStatus.PAID) {
                const staleSubs = await tx.customerPaymentSubmission.findMany({
                    where: {
                        orderId: receivable.orderId,
                        paymentTransactionId: null,
                        status: { in: ['PENDING_MANAGER_REVIEW', 'APPROVED_FOR_FINANCE', 'RETURNED_FOR_CORRECTION'] },
                    },
                    select: { id: true, submissionNo: true, status: true },
                });
                if (staleSubs.length > 0) {
                    await tx.customerPaymentSubmission.updateMany({
                        where: { id: { in: staleSubs.map((s) => s.id) } },
                        data: {
                            status: 'REJECTED',
                            rejectionReason: `Superseded: Invoice ${receivable.invoiceNo} settled in full via ${paymentNo}`,
                        },
                    });
                    for (const s of staleSubs) {
                        await tx.auditLog.create({
                            data: {
                                userId: recordedById,
                                action: 'UPDATE',
                                entityType: 'CustomerPaymentSubmissionReconciliation',
                                entityId: s.id,
                                entityNo: s.submissionNo,
                                oldValues: { status: s.status },
                                newValues: { status: 'REJECTED', reason: `Superseded by ${paymentNo}` },
                            },
                        });
                    }
                }
            }
            if (amount >= notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.SIGNIFICANT_CUSTOMER_PAYMENT_ETB && this.notificationsService) {
                const paidInFull = newStatus === client_1.PaymentStatus.PAID;
                await this.notificationsService.notifyManagersEvent({
                    type: 'PAYMENT',
                    priority: amount >= notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.SIGNIFICANT_BANK_TX_ETB ? 'HIGH' : 'LOW',
                    actionRequired: false,
                    category: 'FINANCE',
                    dedupeKey: `customer-payment-${paymentTxn.id}`,
                    title: paidInFull
                        ? `Invoice Paid in Full — ${receivable.invoiceNo}`
                        : `Customer Payment Recorded — ${paymentTxn.paymentNo}`,
                    message: paidInFull
                        ? `Customer ${receivable.customers?.name || 'Customer'} settled invoice ${receivable.invoiceNo} in full via ${paymentTxn.paymentNo} (ETB ${amount.toLocaleString()}).`
                        : `ETB ${amount.toLocaleString()} received for invoice ${receivable.invoiceNo} (${receivable.customers?.name || 'Customer'}). Remaining balance: ETB ${newBalance.toLocaleString()}.`,
                    entityType: 'CustomerReceivable',
                    entityId: receivable.id,
                }, tx);
            }
            return paymentTxn;
        }, { maxWait: 15000, timeout: 30000 });
    }
    async getAgingReport() {
        const now = new Date();
        const receivables = await this.prisma.customerReceivable.findMany({
            where: { status: { not: client_1.PaymentStatus.PAID } },
            include: { customers: { select: { id: true, name: true, customerId: true, phone: true } } },
            orderBy: { dueDate: 'asc' },
        });
        const buckets = { current: 0, days30: 0, days60: 0, days90: 0, over90: 0 };
        for (const r of receivables) {
            const days = Math.floor((now.getTime() - r.dueDate.getTime()) / 86400000);
            if (days <= 0)
                buckets.current += r.balance;
            else if (days <= 30)
                buckets.days30 += r.balance;
            else if (days <= 60)
                buckets.days60 += r.balance;
            else if (days <= 90)
                buckets.days90 += r.balance;
            else
                buckets.over90 += r.balance;
        }
        return {
            buckets: {
                current: Number(buckets.current.toFixed(2)),
                days30: Number(buckets.days30.toFixed(2)),
                days60: Number(buckets.days60.toFixed(2)),
                days90: Number(buckets.days90.toFixed(2)),
                over90: Number(buckets.over90.toFixed(2)),
            },
            receivables,
            totalOutstanding: Number(receivables.reduce((s, r) => s + r.balance, 0).toFixed(2)),
        };
    }
    async findAllPayables(query) {
        const { search, supplierId, status } = query;
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.max(1, Number(query.limit) || 20);
        const skip = (page - 1) * limit;
        const where = {
            ...(supplierId && { supplierId }),
            ...(status && { status }),
            ...(search && {
                OR: [
                    { payableNo: { contains: search, mode: 'insensitive' } },
                    { invoiceNo: { contains: search, mode: 'insensitive' } },
                    { suppliers: { name: { contains: search, mode: 'insensitive' } } },
                    { purchase_orders: { orderNo: { contains: search, mode: 'insensitive' } } },
                    { receiving_records: { grnNo: { contains: search, mode: 'insensitive' } } },
                ],
            }),
        };
        const [data, total] = await Promise.all([
            this.prisma.supplierPayable.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    suppliers: { select: { id: true, name: true, supplierId: true, phone: true } },
                    purchase_orders: { select: { id: true, orderNo: true, agreedPricePerKg: true } },
                    receiving_records: { select: { id: true, grnNo: true, acceptedWeightKg: true, receivedDate: true } },
                    supplier_payments: {
                        orderBy: { paymentDate: 'desc' },
                        include: {
                            bank_accounts: { select: { id: true, accountName: true, bankName: true } },
                            users: { select: { id: true, name: true } },
                        },
                    },
                },
            }),
            this.prisma.supplierPayable.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findPayableById(id) {
        const payable = await this.prisma.supplierPayable.findUnique({
            where: { id },
            include: {
                suppliers: true,
                purchase_orders: true,
                receiving_records: {
                    include: {
                        quality_inspections: true,
                    },
                },
                supplier_payments: {
                    include: {
                        bank_accounts: true,
                        users: { select: { id: true, name: true, email: true } },
                    },
                },
            },
        });
        if (!payable)
            throw new common_1.NotFoundException(`Supplier payable '${id}' not found.`);
        return payable;
    }
    async recordSupplierPayment(payableId, amount, method, reference, bankAccountId, recordedById, notes, paymentDate) {
        if (!amount || amount <= 0) {
            throw new common_1.BadRequestException('Payment amount must be greater than zero.');
        }
        const payable = await this.prisma.supplierPayable.findUnique({
            where: { id: payableId },
            include: {
                suppliers: { select: { id: true, name: true, email: true, userId: true } },
                purchase_orders: { select: { id: true, orderNo: true } },
            },
        });
        if (!payable)
            throw new common_1.NotFoundException(`Supplier payable '${payableId}' not found.`);
        if (payable.status === client_1.PaymentStatus.PAID) {
            throw new common_1.BadRequestException('Supplier payable obligation is already fully paid.');
        }
        if (amount > payable.balance + 0.01) {
            throw new common_1.BadRequestException(`Supplier payment (ETB ${amount.toLocaleString()}) exceeds remaining payable balance (ETB ${payable.balance.toLocaleString()}).`);
        }
        const parsedDate = paymentDate ? new Date(paymentDate) : new Date();
        const txResult = await this.prisma.$transaction(async (tx) => {
            let bankTxId = null;
            if (bankAccountId) {
                const bankAccount = await tx.bankAccount.findUnique({ where: { id: bankAccountId } });
                if (!bankAccount || !bankAccount.isActive) {
                    throw new common_1.BadRequestException('Selected bank account is invalid or inactive.');
                }
                if (bankAccount.balance < amount) {
                    throw new common_1.BadRequestException(`Insufficient funds in bank account ${bankAccount.accountName} (${bankAccount.bankName}). Available: ETB ${bankAccount.balance.toLocaleString()}, Required: ETB ${amount.toLocaleString()}.`);
                }
                const newBankBalance = Number((bankAccount.balance - amount).toFixed(2));
                const debitGuard = await tx.bankAccount.updateMany({
                    where: { id: bankAccountId, isActive: true, balance: { gte: amount } },
                    data: { balance: newBankBalance },
                });
                if (debitGuard.count === 0) {
                    throw new common_1.BadRequestException('Concurrent bank balance conflict or insufficient funds.');
                }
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
                        bankAccountId,
                        type: 'WITHDRAWAL',
                        amount,
                        balanceAfter: newBankBalance,
                        description: `Supplier payment: ${payable.suppliers.name} (Payable ${payable.payableNo})`,
                        reference: reference || payable.payableNo,
                        transactionDate: parsedDate,
                        recordedById,
                    },
                });
                bankTxId = bankTx.id;
            }
            const currentYear = new Date().getFullYear();
            const countPay = await tx.supplierPayment.count();
            let nextPayNum = countPay + 1;
            let paymentNo = `SPAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
            while (await tx.supplierPayment.findUnique({ where: { paymentNo } })) {
                nextPayNum++;
                paymentNo = `SPAY-${currentYear}-${String(nextPayNum).padStart(4, '0')}`;
            }
            const newPaid = Number((payable.paidAmount + amount).toFixed(2));
            const newBalance = Math.max(0, Number((payable.totalAmount - newPaid).toFixed(2)));
            const newStatus = newBalance <= 0.01 ? client_1.PaymentStatus.PAID : client_1.PaymentStatus.PARTIAL;
            const payableGuard = await tx.supplierPayable.updateMany({
                where: { id: payableId, status: { not: client_1.PaymentStatus.PAID }, balance: { gte: amount - 0.01 } },
                data: {
                    paidAmount: newPaid,
                    balance: newBalance,
                    status: newStatus,
                },
            });
            if (payableGuard.count === 0) {
                throw new common_1.BadRequestException('Supplier payable was modified concurrently. Please refresh and retry.');
            }
            const paymentTxn = await tx.supplierPayment.create({
                data: {
                    paymentNo,
                    supplierId: payable.supplierId,
                    payableId,
                    amount,
                    paymentDate: parsedDate,
                    method: method || 'BANK_TRANSFER',
                    bankAccountId: bankAccountId || null,
                    bankTxRef: bankTxId || null,
                    reference: reference || null,
                    recordedById,
                    notes: notes || undefined,
                    status: client_1.SupplierPaymentStatus.RECORDED,
                    notificationStatus: client_1.NotificationDeliveryStatus.PENDING,
                },
                include: {
                    suppliers: { select: { id: true, name: true, supplierId: true, email: true, userId: true } },
                    bank_accounts: { select: { id: true, accountName: true, bankName: true } },
                    users: { select: { id: true, name: true } },
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: recordedById,
                    action: 'CREATE',
                    entityType: 'SupplierPayment',
                    entityId: paymentTxn.id,
                    entityNo: paymentNo,
                    newValues: {
                        payableId,
                        payableNo: payable.payableNo,
                        supplierId: payable.supplierId,
                        amount,
                        method: method || 'BANK_TRANSFER',
                        newPayableStatus: newStatus,
                        remainingBalance: newBalance,
                    },
                },
            });
            return { paymentTxn, newStatus, newBalance };
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, maxWait: 15000, timeout: 30000 });
        const { paymentTxn, newStatus, newBalance } = txResult;
        const poNo = payable.purchase_orders?.orderNo || payable.payableNo;
        if (this.notificationsService) {
            const entityType = payable.purchaseOrderId ? 'PURCHASE_ORDER' : 'supplier_payable';
            const entityId = payable.purchaseOrderId || payable.id;
            await this.notificationsService.notifyRolesIdempotent({
                roles: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER],
                type: 'PAYMENT',
                title: newStatus === client_1.PaymentStatus.PAID
                    ? `Supplier Payment Completed — ${poNo}`
                    : `Supplier Payment Processing (${paymentTxn.paymentNo}) — ${poNo}`,
                message: newStatus === client_1.PaymentStatus.PAID
                    ? `[Stage 5: Supplier Payment] Accountant completed full payment (${paymentTxn.paymentNo}) of ETB ${amount.toLocaleString()} to ${payable.suppliers.name} for ${poNo}.`
                    : `[Stage 5: Supplier Payment] Accountant recorded partial payment (${paymentTxn.paymentNo}) of ETB ${amount.toLocaleString()} to ${payable.suppliers.name} for ${poNo}. Remaining balance: ETB ${newBalance.toLocaleString()}.`,
                entityType,
                entityId,
            });
        }
        const updatedWithNotif = await this.dispatchSupplierPaymentNotification(paymentTxn.id, payable.suppliers, poNo, newBalance, newStatus);
        return updatedWithNotif || paymentTxn;
    }
    async dispatchSupplierPaymentNotification(paymentId, supplier, poNo, remainingBalance, payableStatus) {
        const payment = await this.prisma.supplierPayment.findUnique({
            where: { id: paymentId },
            include: {
                suppliers: { select: { id: true, name: true, email: true, userId: true } },
                supplier_payables: {
                    include: { purchase_orders: { select: { orderNo: true } } },
                },
                bank_accounts: { select: { id: true, accountName: true, bankName: true } },
                users: { select: { id: true, name: true } },
            },
        });
        if (!payment)
            throw new common_1.NotFoundException('Supplier payment not found.');
        const sup = supplier || payment.suppliers;
        const refPo = poNo || payment.supplier_payables?.purchase_orders?.orderNo || payment.supplier_payables?.payableNo || '';
        const remBal = remainingBalance ?? payment.supplier_payables?.balance ?? 0;
        const payStatus = payableStatus || payment.supplier_payables?.status || client_1.PaymentStatus.PARTIAL;
        let inAppSent = false;
        let emailSent = false;
        const errors = [];
        if (sup.userId) {
            try {
                await this.prisma.notification.create({
                    data: {
                        userId: sup.userId,
                        type: 'PAYMENT',
                        title: `Payment Recorded: ${payment.paymentNo} (${refPo})`,
                        message: `Flavor Coffee recorded a payment of ETB ${payment.amount.toLocaleString()} via ${payment.method} (Ref: ${payment.reference || payment.paymentNo}). Remaining balance: ETB ${remBal.toLocaleString()}. Please review and confirm receipt in your Supplier Portal.`,
                        entityType: 'SupplierPayment',
                        entityId: payment.id,
                    },
                });
                inAppSent = true;
            }
            catch (e) {
                errors.push(`In-app notification error: ${e?.message || 'failed'}`);
            }
        }
        if (sup.email && this.emailService) {
            try {
                const sent = await this.emailService.sendEmail({
                    to: sup.email,
                    subject: `Flavor Coffee Payment Advice — ${payment.paymentNo} (${refPo})`,
                    html: `
            <h2>Supplier Payment Notification</h2>
            <p>Dear ${sup.name},</p>
            <p>Flavor Coffee has recorded a payment for Purchase Order <strong>${refPo}</strong>:</p>
            <ul>
              <li><strong>Payment Reference:</strong> ${payment.paymentNo}${payment.reference ? ` (${payment.reference})` : ''}</li>
              <li><strong>Amount Paid:</strong> ETB ${payment.amount.toLocaleString()}</li>
              <li><strong>Payment Date:</strong> ${new Date(payment.paymentDate).toLocaleDateString()}</li>
              <li><strong>Payment Method:</strong> ${payment.method}</li>
              <li><strong>Remaining Balance:</strong> ETB ${remBal.toLocaleString()} (${payStatus})</li>
            </ul>
            <p>Please log into the Flavor Coffee Supplier Portal to review and confirm receipt of this payment.</p>
          `,
                });
                if (sent)
                    emailSent = true;
                else
                    errors.push('Email transport not configured or delivery returned false');
            }
            catch (e) {
                errors.push(`Email error: ${e?.message || 'failed'}`);
            }
        }
        else if (!sup.email) {
            errors.push('No supplier email address on file');
        }
        const delivered = inAppSent || emailSent;
        return this.prisma.supplierPayment.update({
            where: { id: payment.id },
            data: {
                notificationStatus: delivered ? client_1.NotificationDeliveryStatus.SENT : client_1.NotificationDeliveryStatus.FAILED,
                notificationSentAt: delivered ? new Date() : null,
                notificationError: delivered ? (emailSent ? null : errors.join('; ') || null) : errors.join('; ') || 'No notification channel available',
                status: delivered && payment.status === client_1.SupplierPaymentStatus.RECORDED
                    ? client_1.SupplierPaymentStatus.NOTIFICATION_SENT
                    : payment.status,
            },
            include: {
                suppliers: { select: { id: true, name: true, supplierId: true, email: true } },
                supplier_payables: { select: { id: true, payableNo: true, purchase_orders: { select: { orderNo: true } } } },
                bank_accounts: { select: { id: true, accountName: true, bankName: true } },
                users: { select: { id: true, name: true } },
            },
        });
    }
    async getSupplierPayments(query) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const skip = (page - 1) * limit;
        const where = {
            ...(query.supplierId && { supplierId: query.supplierId }),
            ...(query.status && { status: query.status }),
        };
        const [data, total] = await Promise.all([
            this.prisma.supplierPayment.findMany({
                where,
                skip,
                take: limit,
                orderBy: { paymentDate: 'desc' },
                include: {
                    suppliers: { select: { id: true, name: true, supplierId: true, email: true } },
                    supplier_payables: {
                        select: {
                            id: true,
                            payableNo: true,
                            totalAmount: true,
                            balance: true,
                            status: true,
                            purchase_orders: { select: { id: true, orderNo: true } },
                        },
                    },
                    bank_accounts: { select: { id: true, accountName: true, bankName: true } },
                    users: { select: { id: true, name: true } },
                },
            }),
            this.prisma.supplierPayment.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async getPayablesSummary() {
        const payables = await this.prisma.supplierPayable.findMany({
            include: { suppliers: { select: { name: true } } },
        });
        const now = new Date();
        const totalObligations = payables.reduce((s, p) => s + p.totalAmount, 0);
        const totalPaid = payables.reduce((s, p) => s + p.paidAmount, 0);
        const totalOutstanding = payables.reduce((s, p) => s + p.balance, 0);
        const overdue = payables.filter((p) => p.status !== client_1.PaymentStatus.PAID && p.dueDate < now);
        return {
            totalObligations: Number(totalObligations.toFixed(2)),
            totalPaid: Number(totalPaid.toFixed(2)),
            totalOutstanding: Number(totalOutstanding.toFixed(2)),
            overdueCount: overdue.length,
            overdueAmount: Number(overdue.reduce((s, p) => s + p.balance, 0).toFixed(2)),
            totalCount: payables.length,
        };
    }
    async getSupplierAgingReport() {
        const now = new Date();
        const payables = await this.prisma.supplierPayable.findMany({
            where: { status: { not: client_1.PaymentStatus.PAID } },
            include: { suppliers: { select: { id: true, name: true, supplierId: true } } },
            orderBy: { dueDate: 'asc' },
        });
        const buckets = { current: 0, days30: 0, days60: 0, days90: 0, over90: 0 };
        for (const p of payables) {
            const days = Math.floor((now.getTime() - p.dueDate.getTime()) / 86400000);
            if (days <= 0)
                buckets.current += p.balance;
            else if (days <= 30)
                buckets.days30 += p.balance;
            else if (days <= 60)
                buckets.days60 += p.balance;
            else if (days <= 90)
                buckets.days90 += p.balance;
            else
                buckets.over90 += p.balance;
        }
        return {
            buckets: {
                current: Number(buckets.current.toFixed(2)),
                days30: Number(buckets.days30.toFixed(2)),
                days60: Number(buckets.days60.toFixed(2)),
                days90: Number(buckets.days90.toFixed(2)),
                over90: Number(buckets.over90.toFixed(2)),
            },
            payables,
            totalOutstanding: Number(payables.reduce((s, p) => s + p.balance, 0).toFixed(2)),
        };
    }
    async getFinanceDashboard() {
        return this.prisma.withRetry(async () => {
            const now = new Date();
            const [orders, receivables, payables] = await Promise.all([
                this.prisma.order.findMany({
                    where: { status: { not: 'CANCELLED' } },
                    select: { totalAmount: true, subtotal: true, taxAmount: true, status: true },
                }),
                this.prisma.customerReceivable.findMany({
                    include: { customers: { select: { id: true, name: true } } },
                }),
                this.prisma.supplierPayable.findMany({
                    include: { suppliers: { select: { id: true, name: true } } },
                }),
            ]);
            const [bankAccounts, expenses, recentCustomerPayments] = await Promise.all([
                this.prisma.bankAccount.findMany({
                    where: { isActive: true },
                    include: { bank_transactions: { take: 5, orderBy: { transactionDate: 'desc' } } },
                }),
                this.prisma.expenseRecord.findMany({
                    include: { expense_categories: { select: { name: true } } },
                }),
                this.prisma.paymentTransaction.findMany({
                    take: 8,
                    orderBy: { paymentDate: 'desc' },
                    include: {
                        customers: { select: { name: true } },
                        bank_accounts: { select: { accountName: true, bankName: true } },
                    },
                }),
            ]);
            const [recentSupplierPayments, acceptedLots] = await Promise.all([
                this.prisma.supplierPayment.findMany({
                    take: 8,
                    orderBy: { paymentDate: 'desc' },
                    include: {
                        suppliers: { select: { name: true } },
                        bank_accounts: { select: { accountName: true, bankName: true } },
                    },
                }),
                this.prisma.inventoryLot.findMany({
                    where: {
                        isActive: true,
                        availableWeightKg: { gt: 0 },
                        OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
                    },
                    include: {
                        coffee_origins: { select: { id: true, name: true } },
                        receiving_records: { select: { purchase_orders: { select: { agreedPricePerKg: true } } } },
                    },
                }),
            ]);
            const totalSalesVolume = orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
            const deliveredOrders = orders.filter((o) => ['DELIVERED', 'FULFILLED', 'PAID'].includes(o.status));
            const deliveredRevenue = deliveredOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
            const totalVatCollected = Number(deliveredOrders.reduce((s, o) => s + (o.taxAmount || o.totalAmount * 15 / 115), 0).toFixed(2));
            const netDeliveredRevenue = Number((deliveredRevenue - totalVatCollected).toFixed(2));
            const totalInvoicedAR = receivables.reduce((s, r) => s + r.totalAmount, 0);
            const totalCollectedAR = receivables.reduce((s, r) => s + r.paidAmount, 0);
            const outstandingAR = receivables.reduce((s, r) => s + r.balance, 0);
            const overdueAR = receivables.filter((r) => r.status !== client_1.PaymentStatus.PAID && r.dueDate < now);
            const totalObligationsAP = payables.reduce((s, p) => s + p.totalAmount, 0);
            const totalPaidAP = payables.reduce((s, p) => s + p.paidAmount, 0);
            const outstandingAP = payables.reduce((s, p) => s + p.balance, 0);
            const overdueAP = payables.filter((p) => p.status !== client_1.PaymentStatus.PAID && p.dueDate < now);
            const totalBankBalance = Number(bankAccounts.reduce((s, a) => s + a.balance, 0).toFixed(2));
            const approvedExpenses = expenses.filter((e) => e.status === 'APPROVED');
            const totalExpenses = approvedExpenses.reduce((s, e) => s + e.amount, 0);
            const paidExpenses = approvedExpenses.filter((e) => e.paidAt != null).reduce((s, e) => s + e.amount, 0);
            const pendingExpenseCount = expenses.filter((e) => e.status === 'PENDING').length;
            const expCatMap = new Map();
            for (const e of approvedExpenses) {
                const cat = e.expense_categories?.name || 'Uncategorized';
                const prev = expCatMap.get(cat) || { category: cat, totalAmount: 0, paidAmount: 0, count: 0 };
                prev.totalAmount = Number((prev.totalAmount + e.amount).toFixed(2));
                if (e.paidAt)
                    prev.paidAmount = Number((prev.paidAmount + e.amount).toFixed(2));
                prev.count += 1;
                expCatMap.set(cat, prev);
            }
            let totalInventoryValueETB = 0;
            let greenValueETB = 0;
            let roastedValueETB = 0;
            let totalGreenKg = 0;
            let totalRoastedKg = 0;
            const valByOrigin = new Map();
            for (const lot of acceptedLots) {
                const unitCost = lot.pricePerKg ?? lot.receiving_records?.purchase_orders?.agreedPricePerKg ?? 0;
                const val = lot.availableWeightKg * unitCost;
                totalInventoryValueETB += val;
                if (lot.type === 'GREEN') {
                    greenValueETB += val;
                    totalGreenKg += lot.availableWeightKg;
                }
                else if (lot.type === 'ROASTED') {
                    roastedValueETB += val;
                    totalRoastedKg += lot.availableWeightKg;
                }
                const origName = lot.coffee_origins?.name || 'Unknown';
                const prev = valByOrigin.get(origName) || { origin: origName, weightKg: 0, valueETB: 0 };
                prev.weightKg = Number((prev.weightKg + lot.availableWeightKg).toFixed(2));
                prev.valueETB = Number((prev.valueETB + val).toFixed(2));
                valByOrigin.set(origName, prev);
            }
            const revCustMap = new Map();
            for (const r of receivables) {
                const name = r.customers?.name || 'Customer';
                const prev = revCustMap.get(name) || { customerName: name, invoiced: 0, collected: 0, balance: 0 };
                prev.invoiced = Number((prev.invoiced + r.totalAmount).toFixed(2));
                prev.collected = Number((prev.collected + r.paidAmount).toFixed(2));
                prev.balance = Number((prev.balance + r.balance).toFixed(2));
                revCustMap.set(name, prev);
            }
            return {
                commercial: {
                    totalSalesVolume: Number(totalSalesVolume.toFixed(2)),
                    deliveredRevenue: Number(deliveredRevenue.toFixed(2)),
                    netDeliveredRevenue,
                    totalVatCollected,
                },
                receivables: {
                    totalInvoiced: Number(totalInvoicedAR.toFixed(2)),
                    totalCollected: Number(totalCollectedAR.toFixed(2)),
                    outstanding: Number(outstandingAR.toFixed(2)),
                    overdueCount: overdueAR.length,
                    overdueAmount: Number(overdueAR.reduce((s, r) => s + r.balance, 0).toFixed(2)),
                },
                payables: {
                    totalObligations: Number(totalObligationsAP.toFixed(2)),
                    totalPaid: Number(totalPaidAP.toFixed(2)),
                    outstanding: Number(outstandingAP.toFixed(2)),
                    overdueCount: overdueAP.length,
                    overdueAmount: Number(overdueAP.reduce((s, p) => s + p.balance, 0).toFixed(2)),
                },
                treasury: {
                    totalCashBalance: totalBankBalance,
                    accounts: bankAccounts.map((a) => ({
                        id: a.id,
                        accountName: a.accountName,
                        bankName: a.bankName,
                        accountNumber: a.accountNumber,
                        currency: a.currency,
                        balance: a.balance,
                    })),
                },
                expenses: {
                    totalApproved: Number(totalExpenses.toFixed(2)),
                    totalPaid: Number(paidExpenses.toFixed(2)),
                    pendingCount: pendingExpenseCount,
                    byCategory: Array.from(expCatMap.values()).sort((a, b) => b.totalAmount - a.totalAmount),
                },
                inventoryValuation: {
                    totalValueETB: Number(totalInventoryValueETB.toFixed(2)),
                    greenValueETB: Number(greenValueETB.toFixed(2)),
                    roastedValueETB: Number(roastedValueETB.toFixed(2)),
                    totalGreenKg: Number(totalGreenKg.toFixed(2)),
                    totalRoastedKg: Number(totalRoastedKg.toFixed(2)),
                    byOrigin: Array.from(valByOrigin.values()).sort((a, b) => b.valueETB - a.valueETB),
                },
                revenueByCustomer: Array.from(revCustMap.values()).sort((a, b) => b.invoiced - a.invoiced).slice(0, 8),
                recentCustomerPayments,
                recentSupplierPayments,
            };
        }, 'PaymentsService.getFinanceDashboard');
    }
};
exports.PaymentsService = PaymentsService;
exports.PaymentsService = PaymentsService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __param(2, (0, common_1.Optional)()),
    __param(3, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        sales_commissions_service_1.SalesCommissionsService,
        email_service_1.EmailService])
], PaymentsService);
//# sourceMappingURL=payments.service.js.map