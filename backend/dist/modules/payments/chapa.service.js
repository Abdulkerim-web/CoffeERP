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
var ChapaService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChapaService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const client_1 = require("@prisma/client");
const crypto = require("crypto");
const prisma_service_1 = require("../../prisma/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const sales_commissions_service_1 = require("../sales-commissions/sales-commissions.service");
const CHAPA_V1_API_BASE = 'https://api.chapa.co/v1';
const CHAPA_V2_API_BASE = 'https://api.chapa.global/v2';
let ChapaService = ChapaService_1 = class ChapaService {
    constructor(prisma, config, notificationsService, salesCommissionsService) {
        this.prisma = prisma;
        this.config = config;
        this.notificationsService = notificationsService;
        this.salesCommissionsService = salesCommissionsService;
        this.logger = new common_1.Logger(ChapaService_1.name);
    }
    getSecretKey() {
        return (this.config.get('CHAPA_SECRET_KEY') || '')
            .trim()
            .replace(/^['"]|['"]$/g, '')
            .trim();
    }
    getWebhookSecret() {
        return (this.config.get('CHAPA_WEBHOOK_SECRET') || '')
            .trim()
            .replace(/^['"]|['"]$/g, '')
            .trim();
    }
    resolveApiProfile() {
        const key = this.getSecretKey();
        if (!key) {
            return { apiVersion: 'v1', mode: 'UNCONFIGURED', isPublicKey: false };
        }
        const isPublicKey = key.startsWith('CHAPUBK_') ||
            key.startsWith('CHAPA_TEST_PUB_') ||
            key.startsWith('CHAPA_LIVE_PUB_');
        if (key.startsWith('CHAPA_TEST_')) {
            return { apiVersion: 'v2', mode: 'SANDBOX', isPublicKey };
        }
        if (key.startsWith('CHAPA_LIVE_')) {
            return { apiVersion: 'v2', mode: 'LIVE', isPublicKey };
        }
        if (key.startsWith('CHASECK_TEST-') || key.startsWith('CHAPUBK_TEST-')) {
            return { apiVersion: 'v1', mode: 'SANDBOX', isPublicKey };
        }
        return { apiVersion: 'v1', mode: 'LIVE', isPublicKey };
    }
    resolveEnvironment() {
        return this.resolveApiProfile().mode;
    }
    getConfigStatus() {
        const profile = this.resolveApiProfile();
        return {
            configured: profile.mode !== 'UNCONFIGURED' && !profile.isPublicKey,
            mode: profile.mode,
            apiVersion: profile.apiVersion,
            isPublicKeyMistake: profile.isPublicKey,
            webhookConfigured: this.getWebhookSecret().length > 0,
            currency: 'ETB',
            supportedChannels: ['Telebirr', 'CBE Birr', 'M-Pesa', 'Awash Birr', 'Amole', 'Visa / Mastercard'],
        };
    }
    async resolveActorCustomerId(actor) {
        if (actor.portal_customer_id)
            return actor.portal_customer_id;
        const u = await this.prisma.user.findUnique({
            where: { id: actor.id },
            select: { portal_customer_id: true },
        });
        return u?.portal_customer_id ?? null;
    }
    getAllowedReturnOrigins() {
        const raw = this.config.get('FRONTEND_URL', 'http://localhost:5173');
        const configured = raw
            .split(',')
            .map((u) => u.trim().replace(/\/+$/, ''))
            .filter(Boolean);
        return Array.from(new Set([
            ...configured,
            'http://localhost:5173',
            'http://localhost:5174',
            'http://localhost:3000',
            'https://flavor-coffee-erp.vercel.app',
        ]));
    }
    sanitizeReturnUrl(requested, orderId, txRef) {
        const origins = this.getAllowedReturnOrigins();
        const fallbackOrigin = origins.find((o) => o.startsWith('https://')) || origins[0] || 'http://localhost:5173';
        const defaultUrl = `${fallbackOrigin}/customer-portal/orders/${orderId}?chapa_tx_ref=${encodeURIComponent(txRef)}`;
        if (!requested)
            return defaultUrl;
        try {
            const parsed = new URL(requested);
            const isAllowed = origins.some((origin) => {
                try {
                    return new URL(origin).origin === parsed.origin;
                }
                catch {
                    return false;
                }
            });
            if (!isAllowed) {
                return defaultUrl;
            }
            parsed.searchParams.set('chapa_tx_ref', txRef);
            return parsed.toString();
        }
        catch {
            return defaultUrl;
        }
    }
    buildCallbackUrl() {
        const appUrl = (this.config.get('APP_URL') || '').trim().replace(/\/+$/, '');
        if (!appUrl || appUrl.includes('localhost') || appUrl.includes('127.0.0.1')) {
            return undefined;
        }
        return `${appUrl}/api/v1/payments/chapa/webhook`;
    }
    generateTxRef() {
        const stamp = Date.now().toString(36).toUpperCase();
        const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
        return `FLV-${stamp}-${rand}`;
    }
    async initializeCheckout(dto, actor) {
        const secretKey = this.getSecretKey();
        const { apiVersion, mode, isPublicKey } = this.resolveApiProfile();
        if (!secretKey || mode === 'UNCONFIGURED') {
            throw new common_1.ServiceUnavailableException('Chapa payment gateway is not configured yet. Add CHAPA_SECRET_KEY (your Private/Test Secret Key) to the backend environment variables.');
        }
        if (isPublicKey) {
            throw new common_1.BadRequestException('CHAPA_SECRET_KEY is currently set to a Public Key (CHAPA_TEST_PUB_... / CHAPUBK_...). Replace it with your Private Key from Chapa Dashboard -> Settings -> API Keys.');
        }
        const order = await this.prisma.order.findUnique({
            where: { id: dto.orderId },
            include: {
                customers: {
                    include: {
                        portal_users: {
                            select: { id: true, name: true, email: true, phone: true },
                            take: 1,
                        },
                    },
                },
                customer_receivables: true,
            },
        });
        if (!order) {
            throw new common_1.NotFoundException(`Order '${dto.orderId}' not found.`);
        }
        if (actor.role === client_1.UserRole.CUSTOMER) {
            const actorCustomerId = await this.resolveActorCustomerId(actor);
            if (!actorCustomerId || order.customerId !== actorCustomerId) {
                throw new common_1.ForbiddenException('You can only pay for your own customer orders.');
            }
        }
        if (order.status === client_1.OrderStatus.CANCELLED || order.status === client_1.OrderStatus.REJECTED) {
            throw new common_1.BadRequestException(`Cannot pay for a ${order.status.toLowerCase()} order.`);
        }
        if (order.status === client_1.OrderStatus.PAID || order.customer_receivables?.status === client_1.PaymentStatus.PAID) {
            throw new common_1.BadRequestException('This order is already settled and paid in full.');
        }
        const outstanding = Number((order.customer_receivables?.balance ?? order.totalAmount ?? 0).toFixed(2));
        if (outstanding <= 0.01) {
            throw new common_1.BadRequestException('No remaining payable balance on this order.');
        }
        const amount = dto.amount !== undefined ? Number(Number(dto.amount).toFixed(2)) : outstanding;
        if (!Number.isFinite(amount) || amount < 1) {
            throw new common_1.BadRequestException('Minimum Chapa payment amount is ETB 1.00.');
        }
        if (amount > outstanding + 0.01) {
            throw new common_1.BadRequestException(`Payment amount (ETB ${amount.toLocaleString()}) exceeds outstanding balance (ETB ${outstanding.toLocaleString()}).`);
        }
        const txRef = this.generateTxRef();
        const returnUrl = this.sanitizeReturnUrl(dto.returnUrl, order.id, txRef);
        const callbackUrl = this.buildCallbackUrl();
        const customerName = (order.customers?.contactPerson || order.customers?.name || 'Flavor Customer').trim();
        const nameParts = customerName.split(/\s+/);
        const firstName = nameParts[0] || 'Flavor';
        const lastName = nameParts.slice(1).join(' ') || 'Customer';
        const email = order.customers?.email?.trim() ||
            order.customers?.portal_users?.[0]?.email?.trim() ||
            'orders@flavorcoffee.et';
        const pendingRecord = await this.prisma.chapaTransaction.create({
            data: {
                txRef,
                customerId: order.customerId,
                orderId: order.id,
                receivableId: order.customer_receivables?.id ?? null,
                initiatedByUserId: actor.id,
                amount,
                currency: order.currency || 'ETB',
                status: 'PENDING',
                environment: mode,
            },
        });
        const isV2 = apiVersion === 'v2';
        const endpoint = isV2
            ? `${CHAPA_V2_API_BASE}/payments/hosted`
            : `${CHAPA_V1_API_BASE}/transaction/initialize`;
        const headers = {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
            ...(isV2 ? { 'Idempotency-Key': txRef } : {}),
        };
        const customizationTitle = `Order ${order.orderNo}`.replace(/[^a-zA-Z0-9\s\-_]/g, '').slice(0, 16);
        const customizationDesc = `Flavor Coffee ${order.orderNo}`.replace(/[^a-zA-Z0-9\s\-_]/g, '').slice(0, 50);
        const payload = isV2
            ? {
                amount: Math.round(amount * 100),
                currency: order.currency || 'ETB',
                merchant_reference: txRef,
                customer: {
                    first_name: firstName,
                    last_name: lastName,
                    email,
                    ...(order.customers?.phone ? { phone_number: order.customers.phone } : {}),
                },
                return_url: returnUrl,
                ...(callbackUrl ? { callback_url: callbackUrl } : {}),
                customization: {
                    title: customizationTitle,
                    description: customizationDesc,
                },
            }
            : {
                amount: amount.toFixed(2),
                currency: order.currency || 'ETB',
                email,
                first_name: firstName,
                last_name: lastName,
                tx_ref: txRef,
                return_url: returnUrl,
                ...(callbackUrl ? { callback_url: callbackUrl } : {}),
                ...(order.customers?.phone ? { phone_number: order.customers.phone } : {}),
                customization: {
                    title: customizationTitle,
                    description: customizationDesc,
                },
            };
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers,
                body: JSON.stringify(payload),
            });
            const body = (await response.json());
            const checkoutUrl = body?.data?.checkout_url;
            const returnedChapaRef = body?.data?.chapa_reference || body?.data?.reference || null;
            if (!response.ok || body?.status !== 'success' || !checkoutUrl) {
                const reason = body?.message || `Chapa initialize failed (${response.status})`;
                await this.prisma.chapaTransaction.update({
                    where: { id: pendingRecord.id },
                    data: {
                        status: 'FAILED',
                        failureReason: String(reason),
                        rawInitResponse: body,
                    },
                });
                throw new common_1.BadRequestException(String(reason));
            }
            const updated = await this.prisma.chapaTransaction.update({
                where: { id: pendingRecord.id },
                data: {
                    checkoutUrl,
                    ...(returnedChapaRef ? { chapaRef: returnedChapaRef } : {}),
                    rawInitResponse: body,
                },
            });
            return {
                txRef: updated.txRef,
                checkoutUrl,
                amount: updated.amount,
                currency: updated.currency,
                mode,
                transaction: updated,
            };
        }
        catch (error) {
            if (error instanceof common_1.BadRequestException)
                throw error;
            const message = error instanceof Error ? error.message : 'Unable to reach Chapa payment gateway';
            await this.prisma.chapaTransaction
                .update({
                where: { id: pendingRecord.id },
                data: { status: 'FAILED', failureReason: message },
            })
                .catch(() => null);
            throw new common_1.ServiceUnavailableException(`Chapa initialization error: ${message}`);
        }
    }
    async verifyAndSettleTransaction(txRef, actor) {
        const txRow = await this.prisma.chapaTransaction.findUnique({
            where: { txRef },
            include: {
                order: true,
                customer: { select: { id: true, name: true, paymentTermsDays: true } },
                payment_transaction: { select: { id: true, paymentNo: true, amount: true, method: true } },
            },
        });
        if (!txRow) {
            throw new common_1.NotFoundException(`Chapa transaction '${txRef}' not found.`);
        }
        if (actor?.role === client_1.UserRole.CUSTOMER) {
            const actorCustomerId = await this.resolveActorCustomerId(actor);
            if (!actorCustomerId || txRow.customerId !== actorCustomerId) {
                throw new common_1.ForbiddenException('You do not have permission to view this payment transaction.');
            }
        }
        if (txRow.status === 'SUCCESS' && txRow.settledAt) {
            return {
                settled: true,
                alreadySettled: true,
                transaction: txRow,
            };
        }
        const secretKey = this.getSecretKey();
        const { apiVersion, isPublicKey } = this.resolveApiProfile();
        if (!secretKey || isPublicKey) {
            throw new common_1.ServiceUnavailableException('CHAPA_SECRET_KEY must be set to your Private/Secret Key on the backend.');
        }
        const isV2 = apiVersion === 'v2';
        const verifyUrl = isV2
            ? `${CHAPA_V2_API_BASE}/payments/${encodeURIComponent(txRow.chapaRef || txRef)}/verify`
            : `${CHAPA_V1_API_BASE}/transaction/verify/${encodeURIComponent(txRef)}`;
        const response = await fetch(verifyUrl, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${secretKey}`,
            },
        });
        const verifyBody = (await response.json());
        const chData = verifyBody?.data;
        const normalizedChStatus = String(chData?.status || '').toUpperCase();
        if (!response.ok || verifyBody?.status !== 'success' || normalizedChStatus !== 'SUCCESS') {
            const chStatus = normalizedChStatus.toLowerCase();
            const nextStatus = chStatus === 'failed' ? 'FAILED' : chStatus === 'cancelled' ? 'CANCELLED' : txRow.status;
            const updated = await this.prisma.chapaTransaction.update({
                where: { id: txRow.id },
                data: {
                    status: nextStatus,
                    failureReason: nextStatus === 'PENDING' ? null : verifyBody?.message || `Chapa status: ${chStatus || 'pending'}`,
                    rawVerifyResponse: verifyBody,
                },
            });
            return {
                settled: false,
                alreadySettled: false,
                status: updated.status,
                message: verifyBody?.message || 'Transaction not completed yet',
                transaction: updated,
            };
        }
        const returnedRef = chData?.merchant_reference || chData?.tx_ref;
        if (returnedRef && returnedRef !== txRow.txRef) {
            throw new common_1.BadRequestException('Chapa verification transaction reference mismatch.');
        }
        const paidAmount = chData?.amount !== undefined
            ? isV2
                ? Number(chData.amount) / 100
                : Number(chData.amount)
            : txRow.amount;
        if (!Number.isFinite(paidAmount) || paidAmount + 0.01 < txRow.amount) {
            await this.prisma.chapaTransaction.update({
                where: { id: txRow.id },
                data: {
                    status: 'FAILED',
                    failureReason: `Paid amount (${paidAmount}) is below expected amount (${txRow.amount}).`,
                    rawVerifyResponse: verifyBody,
                },
            });
            throw new common_1.BadRequestException('Verified Chapa amount does not match expected order payment amount.');
        }
        if (chData?.currency && chData.currency.toUpperCase() !== txRow.currency.toUpperCase()) {
            throw new common_1.BadRequestException(`Currency mismatch: expected ${txRow.currency}, got ${chData.currency}.`);
        }
        return this.settleVerifiedChapaTransaction(txRow.id, chData?.chapa_reference || chData?.reference || txRow.chapaRef || null, chData?.method || chData?.payment_method || null, verifyBody, actor?.id || txRow.initiatedByUserId || undefined);
    }
    async settleVerifiedChapaTransaction(chapaTxId, chapaRef, channel, verifyBody, actorUserId) {
        const result = await this.prisma.$transaction(async (tx) => {
            const claimTime = new Date();
            const claimed = await tx.chapaTransaction.updateMany({
                where: { id: chapaTxId, settledAt: null },
                data: {
                    status: 'SUCCESS',
                    chapaRef,
                    paymentMethod: channel || 'chapa',
                    verifiedAt: claimTime,
                    settledAt: claimTime,
                    rawVerifyResponse: verifyBody,
                },
            });
            const txRow = await tx.chapaTransaction.findUnique({
                where: { id: chapaTxId },
                include: {
                    order: { include: { fulfillment: true } },
                    customer: true,
                },
            });
            if (!txRow)
                throw new common_1.NotFoundException('Chapa transaction not found.');
            if (claimed.count === 0) {
                return { settled: true, alreadySettled: true, transaction: txRow, paymentNo: null, orderPaid: false };
            }
            const fallbackRecorder = actorUserId ||
                txRow.initiatedByUserId ||
                (await tx.user.findFirst({
                    where: { role: { in: [client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER] }, status: 'ACTIVE' },
                    select: { id: true },
                }))?.id;
            if (!fallbackRecorder) {
                throw new common_1.BadRequestException('No active ERP user available to attribute settlement.');
            }
            let receivable = await tx.customerReceivable.findUnique({ where: { orderId: txRow.orderId } });
            const yr = claimTime.getFullYear();
            if (!receivable) {
                const termsDays = txRow.customer?.paymentTermsDays || 30;
                const count = await tx.customerReceivable.count();
                let seq = count + 1;
                let invoiceNo = `INV-${yr}-${String(seq).padStart(4, '0')}`;
                while (await tx.customerReceivable.findUnique({ where: { invoiceNo } })) {
                    seq++;
                    invoiceNo = `INV-${yr}-${String(seq).padStart(4, '0')}`;
                }
                receivable = await tx.customerReceivable.create({
                    data: {
                        invoiceNo,
                        orderId: txRow.orderId,
                        customerId: txRow.customerId,
                        totalAmount: txRow.order.totalAmount,
                        paidAmount: 0,
                        balance: txRow.order.totalAmount,
                        status: client_1.PaymentStatus.UNPAID,
                        dueDate: new Date(Date.now() + termsDays * 86400000),
                    },
                });
            }
            const configuredBankId = (this.config.get('CHAPA_DEFAULT_BANK_ACCOUNT_ID') || '').trim();
            let bankAccount = configuredBankId
                ? await tx.bankAccount.findFirst({ where: { id: configuredBankId, isActive: true } })
                : null;
            if (!bankAccount) {
                bankAccount =
                    (await tx.bankAccount.findFirst({
                        where: { isActive: true, accountName: { contains: 'chapa', mode: 'insensitive' } },
                        orderBy: { createdAt: 'asc' },
                    })) ||
                        (await tx.bankAccount.findFirst({
                            where: { isActive: true },
                            orderBy: { createdAt: 'asc' },
                        }));
            }
            const amount = Number(txRow.amount);
            let bankTxNo = null;
            if (bankAccount) {
                const newBankBalance = Number((Number(bankAccount.balance) + amount).toFixed(2));
                const btxCount = await tx.bankTransaction.count();
                let btxSeq = btxCount + 1;
                let transactionNo = `BTX-${yr}-${String(btxSeq).padStart(4, '0')}`;
                while (await tx.bankTransaction.findUnique({ where: { transactionNo } })) {
                    btxSeq++;
                    transactionNo = `BTX-${yr}-${String(btxSeq).padStart(4, '0')}`;
                }
                bankTxNo = transactionNo;
                await tx.bankTransaction.create({
                    data: {
                        transactionNo,
                        bankAccountId: bankAccount.id,
                        type: 'DEPOSIT',
                        amount,
                        balanceAfter: newBankBalance,
                        description: `Chapa online payment (${channel || 'chapa'}): ${txRow.customer.name} (${txRow.order.orderNo})`,
                        reference: chapaRef || txRow.txRef,
                        transactionDate: claimTime,
                        recordedById: fallbackRecorder,
                    },
                });
                await tx.bankAccount.update({
                    where: { id: bankAccount.id },
                    data: { balance: newBankBalance },
                });
            }
            const newPaid = Number((receivable.paidAmount + amount).toFixed(2));
            const newRecBalance = Math.max(0, Number((receivable.totalAmount - newPaid).toFixed(2)));
            const newRecStatus = newRecBalance <= 0.01 ? client_1.PaymentStatus.PAID : client_1.PaymentStatus.PARTIAL;
            await tx.customerReceivable.update({
                where: { id: receivable.id },
                data: {
                    paidAmount: newPaid,
                    balance: newRecBalance,
                    status: newRecStatus,
                },
            });
            const payCount = await tx.paymentTransaction.count();
            let paySeq = payCount + 1;
            let paymentNo = `PAY-${yr}-${String(paySeq).padStart(4, '0')}`;
            while (await tx.paymentTransaction.findUnique({ where: { paymentNo } })) {
                paySeq++;
                paymentNo = `PAY-${yr}-${String(paySeq).padStart(4, '0')}`;
            }
            const methodTag = channel ? `CHAPA_${channel.toUpperCase()}` : 'CHAPA_ONLINE';
            const paymentTxn = await tx.paymentTransaction.create({
                data: {
                    paymentNo,
                    customerId: txRow.customerId,
                    receivableId: receivable.id,
                    amount,
                    paymentDate: claimTime,
                    method: methodTag,
                    reference: chapaRef || txRow.txRef,
                    bankAccountId: bankAccount?.id ?? null,
                    recordedById: fallbackRecorder,
                    notes: `Settled automatically via Chapa (${txRow.environment}, txRef: ${txRow.txRef}${bankTxNo ? `, ${bankTxNo}` : ''})`,
                },
            });
            const finalizedChapa = await tx.chapaTransaction.update({
                where: { id: txRow.id },
                data: {
                    receivableId: receivable.id,
                    paymentTransactionId: paymentTxn.id,
                },
            });
            if (this.salesCommissionsService) {
                await this.salesCommissionsService.accrueCommissionForPaymentTx(tx, paymentTxn);
            }
            let orderPaid = false;
            if (newRecStatus === client_1.PaymentStatus.PAID) {
                const postDeliveryStatuses = [client_1.OrderStatus.DELIVERED, client_1.OrderStatus.FULFILLED];
                if (postDeliveryStatuses.includes(txRow.order.status)) {
                    await tx.order.update({
                        where: { id: txRow.orderId },
                        data: { status: client_1.OrderStatus.PAID },
                    });
                    orderPaid = true;
                    if (txRow.order.fulfillment) {
                        await tx.orderFulfillment.update({
                            where: { id: txRow.order.fulfillment.id },
                            data: { status: client_1.FulfillmentStatus.COMPLETED },
                        });
                    }
                }
                await tx.customerPaymentSubmission.updateMany({
                    where: {
                        orderId: txRow.orderId,
                        paymentTransactionId: null,
                        status: {
                            in: [
                                client_1.PaymentSubmissionStatus.PENDING_MANAGER_REVIEW,
                                client_1.PaymentSubmissionStatus.APPROVED_FOR_FINANCE,
                                client_1.PaymentSubmissionStatus.RETURNED_FOR_CORRECTION,
                            ],
                        },
                    },
                    data: {
                        status: client_1.PaymentSubmissionStatus.REJECTED,
                        rejectionReason: `Settled online via Chapa (${paymentNo})`,
                    },
                });
            }
            await tx.auditLog.create({
                data: {
                    userId: fallbackRecorder,
                    action: client_1.AuditAction.CREATE,
                    entityType: 'ChapaPaymentSettlement',
                    entityId: finalizedChapa.id,
                    entityNo: txRow.txRef,
                    newValues: {
                        paymentNo,
                        invoiceNo: receivable.invoiceNo,
                        orderNo: txRow.order.orderNo,
                        amount,
                        method: methodTag,
                        chapaRef,
                        receivableStatus: newRecStatus,
                        orderPaid,
                    },
                },
            });
            return {
                settled: true,
                alreadySettled: false,
                transaction: finalizedChapa,
                paymentNo,
                invoiceNo: receivable.invoiceNo,
                orderNo: txRow.order.orderNo,
                customerId: txRow.customerId,
                customerName: txRow.customer.name,
                amount,
                orderPaid,
            };
        });
        if (!result.alreadySettled && this.notificationsService) {
            await this.notificationsService
                .notifyRolesIdempotent({
                roles: [client_1.UserRole.ACCOUNTANT, client_1.UserRole.GENERAL_MANAGER],
                type: client_1.NotificationType.PAYMENT,
                priority: 'HIGH',
                actionRequired: false,
                category: 'PAYMENTS',
                dedupeKey: `chapa-settled-${chapaTxId}`,
                title: `Chapa Payment Received — ${result.paymentNo}`,
                message: `${result.customerName} paid ETB ${Number(result.amount).toLocaleString()} online via Chapa for ${result.orderNo} (Invoice ${result.invoiceNo}).`,
                entityType: 'CustomerReceivable',
                entityId: result.transaction.receivableId || chapaTxId,
            })
                .catch(() => null);
            await this.notificationsService
                .notifyCustomerByCustomerId?.({
                customerId: result.customerId,
                type: client_1.NotificationType.PAYMENT,
                priority: 'MEDIUM',
                actionRequired: false,
                category: 'PAYMENTS',
                dedupeKey: `cust-chapa-settled-${chapaTxId}`,
                title: `Payment Confirmed — ${result.orderNo}`,
                message: `Thank you! Your Chapa payment of ETB ${Number(result.amount).toLocaleString()} (${result.paymentNo}) has been verified and posted to Invoice ${result.invoiceNo}.`,
                entityType: 'Order',
                entityId: result.transaction.orderId,
            })
                .catch(() => null);
        }
        return result;
    }
    safeCompareHex(a, b) {
        const cleanA = a.trim().toLowerCase();
        const cleanB = b.trim().toLowerCase();
        if (cleanA.length !== cleanB.length || cleanA.length === 0)
            return false;
        try {
            return crypto.timingSafeEqual(Buffer.from(cleanA, 'utf8'), Buffer.from(cleanB, 'utf8'));
        }
        catch {
            return false;
        }
    }
    async handleWebhook(rawBody, body, headers) {
        const webhookSecret = this.getWebhookSecret();
        const isProd = this.config.get('NODE_ENV') === 'production';
        if (isProd && !webhookSecret) {
            throw new common_1.ServiceUnavailableException('CHAPA_WEBHOOK_SECRET is required in production.');
        }
        if (webhookSecret) {
            const payloadSig = String(headers['chapa-signature'] || headers['Chapa-Signature'] || '');
            const secretSig = String(headers['x-chapa-signature'] || headers['X-Chapa-Signature'] || '');
            const rawBuffer = rawBody ?? Buffer.from(JSON.stringify(body || {}), 'utf8');
            const expectedPayloadHmac = crypto
                .createHmac('sha256', webhookSecret)
                .update(rawBuffer)
                .digest('hex');
            const expectedSecretHmac = crypto
                .createHmac('sha256', webhookSecret)
                .update(webhookSecret)
                .digest('hex');
            const validPayloadSig = this.safeCompareHex(payloadSig, expectedPayloadHmac);
            const validSecretSig = this.safeCompareHex(secretSig, expectedSecretHmac) || this.safeCompareHex(secretSig, expectedPayloadHmac);
            if (!validPayloadSig && !validSecretSig) {
                this.logger.warn('Rejected Chapa webhook due to invalid HMAC signature.');
                throw new common_1.UnauthorizedException('Invalid Chapa webhook signature.');
            }
        }
        let txRef = typeof body?.tx_ref === 'string'
            ? body.tx_ref.trim()
            : typeof body?.merchant_reference === 'string'
                ? body.merchant_reference.trim()
                : '';
        if (!txRef && typeof body?.chapa_reference === 'string' && body.chapa_reference.trim()) {
            const byChapaRef = await this.prisma.chapaTransaction.findFirst({
                where: { chapaRef: body.chapa_reference.trim() },
                select: { txRef: true },
            });
            if (byChapaRef)
                txRef = byChapaRef.txRef;
        }
        if (!txRef) {
            return { received: true, ignored: true, reason: 'No tx_ref or merchant_reference in webhook payload' };
        }
        const verified = await this.verifyAndSettleTransaction(txRef);
        return {
            received: true,
            txRef,
            ...verified,
        };
    }
    async listTransactions(query, actor) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
        const skip = (page - 1) * limit;
        const where = {};
        if (actor.role === client_1.UserRole.CUSTOMER) {
            const actorCustomerId = await this.resolveActorCustomerId(actor);
            if (!actorCustomerId) {
                throw new common_1.ForbiddenException('Customer account is not linked.');
            }
            where.customerId = actorCustomerId;
        }
        if (query.orderId)
            where.orderId = query.orderId;
        if (query.status)
            where.status = query.status;
        const [rows, total] = await Promise.all([
            this.prisma.chapaTransaction.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    customer: { select: { id: true, name: true, customerId: true } },
                    order: { select: { id: true, orderNo: true, status: true, totalAmount: true } },
                    receivable: { select: { id: true, invoiceNo: true, status: true, balance: true } },
                    payment_transaction: { select: { id: true, paymentNo: true, method: true } },
                },
            }),
            this.prisma.chapaTransaction.count({ where }),
        ]);
        return {
            transactions: rows,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }
};
exports.ChapaService = ChapaService;
exports.ChapaService = ChapaService = ChapaService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Optional)()),
    __param(3, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        notifications_service_1.NotificationsService,
        sales_commissions_service_1.SalesCommissionsService])
], ChapaService);
//# sourceMappingURL=chapa.service.js.map