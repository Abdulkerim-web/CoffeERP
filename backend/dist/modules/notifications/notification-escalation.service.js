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
var NotificationEscalationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationEscalationService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const notification_thresholds_config_1 = require("./notification-thresholds.config");
let NotificationEscalationService = NotificationEscalationService_1 = class NotificationEscalationService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(NotificationEscalationService_1.name);
        this.isRunning = false;
    }
    async handleHourlyEscalations() {
        if (this.isRunning) {
            this.logger.warn('Skipping escalation sweep because previous run is still active.');
            return;
        }
        this.isRunning = true;
        try {
            await this.runEscalationSweep();
        }
        catch (err) {
            const error = err;
            this.logger.error(`Escalation sweep failed: ${error.message}`, error.stack);
        }
        finally {
            this.isRunning = false;
        }
    }
    async runEscalationSweep(now = new Date()) {
        const managers = await this.prisma.user.findMany({
            where: {
                role: { in: [client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER] },
                status: 'ACTIVE',
            },
            select: { id: true },
        });
        if (!managers.length)
            return { emitted: 0 };
        const managerIds = managers.map((m) => m.id);
        let emitted = 0;
        const hoursAgo = (h) => new Date(now.getTime() - h * 3600000);
        const reminderCutoff = hoursAgo(notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_REMINDER_HOURS);
        const escalationCutoff = hoursAgo(notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_ESCALATION_HOURS);
        const emitOnce = async (params) => {
            for (const userId of managerIds) {
                const alreadySent = await this.prisma.notification.findFirst({
                    where: { userId, dedupeKey: params.dedupeKey },
                    select: { id: true },
                });
                if (!alreadySent) {
                    try {
                        await this.prisma.notification.create({
                            data: {
                                userId,
                                type: params.type,
                                priority: params.priority,
                                actionRequired: params.actionRequired,
                                category: params.category,
                                dedupeKey: params.dedupeKey,
                                title: params.title,
                                message: params.message,
                                entityType: params.entityType,
                                entityId: params.entityId,
                            },
                        });
                        emitted++;
                    }
                    catch (err) {
                        if (err?.code !== 'P2002')
                            throw err;
                    }
                }
            }
        };
        const pendingOrders = await this.prisma.order.findMany({
            where: { status: 'PENDING_APPROVAL', updatedAt: { lte: reminderCutoff } },
            include: { customers: { select: { name: true } } },
            take: 50,
        });
        for (const o of pendingOrders) {
            const isEscalated = o.updatedAt <= escalationCutoff;
            const stage = isEscalated ? '48h' : '24h';
            await emitOnce({
                dedupeKey: `esc-order-${o.id}-${stage}`,
                type: 'ORDER',
                priority: isEscalated ? 'HIGH' : 'MEDIUM',
                actionRequired: true,
                category: 'ORDERS',
                title: isEscalated
                    ? `Overdue Order Approval (${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_ESCALATION_HOURS}h+) — ${o.orderNo}`
                    : `Pending Order Reminder (${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_REMINDER_HOURS}h+) — ${o.orderNo}`,
                message: `Sales order ${o.orderNo} for ${o.customers?.name || 'Customer'} (ETB ${Number(o.totalAmount || 0).toLocaleString()}) is still awaiting Manager approval.`,
                entityType: 'Order',
                entityId: o.id,
            });
        }
        const pendingExpenses = await this.prisma.expenseRecord.findMany({
            where: { status: 'PENDING', updatedAt: { lte: reminderCutoff } },
            include: { expense_categories: { select: { name: true } } },
            take: 50,
        });
        for (const exp of pendingExpenses) {
            const isEscalated = exp.updatedAt <= escalationCutoff;
            const stage = isEscalated ? '48h' : '24h';
            await emitOnce({
                dedupeKey: `esc-expense-${exp.id}-${stage}`,
                type: 'APPROVAL',
                priority: isEscalated ? 'HIGH' : 'MEDIUM',
                actionRequired: true,
                category: 'FINANCE',
                title: isEscalated
                    ? `Overdue Expense Approval (${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_ESCALATION_HOURS}h+) — ${exp.expenseNo}`
                    : `Pending Expense Reminder (${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_REMINDER_HOURS}h+) — ${exp.expenseNo}`,
                message: `Expense ${exp.expenseNo} (${exp.expense_categories?.name || 'Expense'}, ETB ${Number(exp.amount || 0).toLocaleString()}) is still awaiting Manager review.`,
                entityType: 'ExpenseRecord',
                entityId: exp.id,
            });
        }
        const pendingPRs = await this.prisma.purchaseRequest.findMany({
            where: { status: 'PENDING', supplierStatus: 'ACCEPTED', updatedAt: { lte: reminderCutoff } },
            include: { coffee_origins: { select: { name: true } } },
            take: 50,
        });
        for (const pr of pendingPRs) {
            const isEscalated = pr.updatedAt <= escalationCutoff;
            const stage = isEscalated ? '48h' : '24h';
            await emitOnce({
                dedupeKey: `esc-pr-${pr.id}-${stage}`,
                type: 'PURCHASE_REQUEST',
                priority: isEscalated ? 'HIGH' : 'MEDIUM',
                actionRequired: true,
                category: 'PROCUREMENT',
                title: isEscalated
                    ? `Overdue Purchase Request (${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_ESCALATION_HOURS}h+) — ${pr.requestNo}`
                    : `Pending Purchase Request (${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_REMINDER_HOURS}h+) — ${pr.requestNo}`,
                message: `Purchase request ${pr.requestNo} (${pr.quantityKg} kg ${pr.coffee_origins?.name || ''}) has supplier acceptance and awaits Manager approval.`,
                entityType: 'PURCHASE_REQUEST',
                entityId: pr.id,
            });
        }
        const pendingPayments = await this.prisma.customerPaymentSubmission.findMany({
            where: { status: 'PENDING_MANAGER_REVIEW', createdAt: { lte: reminderCutoff } },
            include: { order: { select: { orderNo: true } }, customer: { select: { name: true } } },
            take: 50,
        });
        for (const sub of pendingPayments) {
            const isEscalated = sub.createdAt <= escalationCutoff;
            const stage = isEscalated ? '48h' : '24h';
            await emitOnce({
                dedupeKey: `esc-cps-${sub.id}-${stage}`,
                type: 'PAYMENT',
                priority: isEscalated ? 'HIGH' : 'MEDIUM',
                actionRequired: true,
                category: 'FINANCE',
                title: isEscalated
                    ? `Overdue Receipt Verification (${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.APPROVAL_ESCALATION_HOURS}h+) — ${sub.submissionNo}`
                    : `Pending Receipt Verification — ${sub.submissionNo}`,
                message: `Payment receipt ${sub.submissionNo} from ${sub.customer?.name || 'Customer'} for ${sub.order?.orderNo || 'Order'} (ETB ${Number(sub.submittedAmount || 0).toLocaleString()}) is awaiting review.`,
                entityType: 'CustomerPaymentSubmission',
                entityId: sub.id,
            });
        }
        const pendingLeaves = await this.prisma.leaveRequest.findMany({
            where: { status: 'PENDING', createdAt: { lte: reminderCutoff } },
            include: { users_leave_requests_userIdTousers: { select: { name: true } } },
            take: 50,
        });
        for (const lv of pendingLeaves) {
            const isEscalated = lv.createdAt <= escalationCutoff;
            const stage = isEscalated ? '48h' : '24h';
            await emitOnce({
                dedupeKey: `esc-leave-${lv.id}-${stage}`,
                type: 'APPROVAL',
                priority: isEscalated ? 'HIGH' : 'MEDIUM',
                actionRequired: true,
                category: 'HR',
                title: `Pending Leave Request — ${lv.requestNo}`,
                message: `Leave request ${lv.requestNo} by ${lv.users_leave_requests_userIdTousers?.name || 'Employee'} (${lv.daysRequested} days) awaits approval.`,
                entityType: 'LeaveRequest',
                entityId: lv.id,
            });
        }
        const receivingCutoff = hoursAgo(notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.STALLED_RECEIVING_HOURS);
        const stalledReceiving = await this.prisma.receivingRecord.findMany({
            where: {
                status: { in: ['TEMPORARY_HOLDING', 'AWAITING_QC', 'PENDING_QC'] },
                createdAt: { lte: receivingCutoff },
            },
            include: { suppliers: { select: { name: true } } },
            take: 30,
        });
        for (const rec of stalledReceiving) {
            await emitOnce({
                dedupeKey: `stalled-receiving-${rec.id}`,
                type: 'QC_UPDATE',
                priority: 'MEDIUM',
                actionRequired: false,
                category: 'RECEIVING',
                title: `Stalled Receiving / QC Inspection — ${rec.grnNo}`,
                message: `Receiving ${rec.grnNo} from ${rec.suppliers?.name || 'Supplier'} has remained in ${rec.status} for over ${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.STALLED_RECEIVING_HOURS} hours.`,
                entityType: 'RECEIVING_RECORD',
                entityId: rec.id,
            });
        }
        const roastingCutoff = hoursAgo(notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.STALLED_ROASTING_HOURS);
        const stalledRoasting = await this.prisma.roastingBatch.findMany({
            where: {
                status: 'IN_PROGRESS',
                startedAt: { lte: roastingCutoff },
            },
            take: 30,
        });
        for (const batch of stalledRoasting) {
            await emitOnce({
                dedupeKey: `stalled-roasting-${batch.id}`,
                type: 'STOCK_ALERT',
                priority: 'HIGH',
                actionRequired: true,
                category: 'PRODUCTION',
                title: `Roasting Batch Delayed — ${batch.batchNo}`,
                message: `Roasting batch ${batch.batchNo} has been IN_PROGRESS for over ${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.STALLED_ROASTING_HOURS} hours without completion.`,
                entityType: 'ROASTING_BATCH',
                entityId: batch.id,
            });
        }
        const deliveryCutoff = hoursAgo(notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.OVERDUE_DELIVERY_HOURS);
        const overdueDeliveries = await this.prisma.deliveryRecord.findMany({
            where: {
                status: 'OUT_FOR_DELIVERY',
                pickedUpAt: { lte: deliveryCutoff },
            },
            include: { orders: { select: { orderNo: true } } },
            take: 30,
        });
        for (const del of overdueDeliveries) {
            await emitOnce({
                dedupeKey: `overdue-delivery-${del.id}`,
                type: 'DELIVERY',
                priority: 'HIGH',
                actionRequired: true,
                category: 'DELIVERY',
                title: `Overdue Delivery — ${del.deliveryNo}`,
                message: `Delivery ${del.deliveryNo} for Order ${del.orders?.orderNo || del.orderId} has been OUT_FOR_DELIVERY for over ${notification_thresholds_config_1.NOTIFICATION_THRESHOLDS.OVERDUE_DELIVERY_HOURS} hours.`,
                entityType: 'DeliveryRecord',
                entityId: del.id,
            });
        }
        return { emitted };
    }
};
exports.NotificationEscalationService = NotificationEscalationService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_HOUR),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], NotificationEscalationService.prototype, "handleHourlyEscalations", null);
exports.NotificationEscalationService = NotificationEscalationService = NotificationEscalationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], NotificationEscalationService);
//# sourceMappingURL=notification-escalation.service.js.map