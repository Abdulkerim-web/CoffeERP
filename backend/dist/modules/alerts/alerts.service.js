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
var AlertsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlertsService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../prisma/prisma.service");
const email_service_1 = require("../email/email.service");
const telegram_service_1 = require("../telegram/telegram.service");
let AlertsService = AlertsService_1 = class AlertsService {
    constructor(prisma, emailService, telegramService) {
        this.prisma = prisma;
        this.emailService = emailService;
        this.telegramService = telegramService;
        this.logger = new common_1.Logger(AlertsService_1.name);
    }
    async checkLowStockAlerts() {
        this.logger.log('Checking for low stock alerts...');
        try {
            const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'LOW_STOCK', isEnabled: true } });
            if (!rule)
                return;
            const threshold = rule.threshold || 100;
            const lowStockLots = await this.prisma.inventoryLot.findMany({
                where: { isActive: true, availableWeightKg: { lte: threshold } },
                include: { coffee_origins: true, warehouses: true },
                take: 20,
            });
            for (const lot of lowStockLots) {
                await this.triggerAlert({
                    alertType: 'LOW_STOCK',
                    title: 'Low Stock Alert',
                    message: `Stock for ${lot.coffee_origins.name} in ${lot.warehouses.name} is low (${lot.availableWeightKg}kg remaining). Lot: ${lot.lotNo}`,
                    severity: lot.availableWeightKg < threshold / 2 ? 'critical' : 'warning',
                    entityType: 'INVENTORY_LOT',
                    entityId: lot.id,
                    recipientRoles: rule.recipientRoles,
                    recipientEmails: rule.recipientEmails,
                });
            }
            await this.prisma.alertRule.update({ where: { id: rule.id }, data: { lastCheckedAt: new Date() } });
            this.logger.log(`Low stock check completed. Found ${lowStockLots.length} alerts.`);
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to check low stock alerts: ${err.message}`, err.stack);
        }
    }
    async checkOverdueInvoices() {
        this.logger.log('Checking for overdue invoices...');
        try {
            const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'OVERDUE_INVOICE', isEnabled: true } });
            if (!rule)
                return;
            const today = new Date();
            const overdueReceivables = await this.prisma.customerReceivable.findMany({
                where: { status: { in: ['UNPAID', 'PARTIAL'] }, dueDate: { lt: today } },
                include: { customers: true, orders: true },
                take: 20,
            });
            for (const receivable of overdueReceivables) {
                const daysOverdue = Math.floor((today.getTime() - receivable.dueDate.getTime()) / (1000 * 60 * 60 * 24));
                await this.triggerAlert({
                    alertType: 'OVERDUE_INVOICE',
                    title: 'Overdue Invoice Alert',
                    message: `Invoice ${receivable.invoiceNo} for ${receivable.customers.name} is ${daysOverdue} days overdue. Amount: ETB ${receivable.balance.toFixed(2)}`,
                    severity: daysOverdue > 30 ? 'critical' : 'warning',
                    entityType: 'CUSTOMER_RECEIVABLE',
                    entityId: receivable.id,
                    recipientRoles: rule.recipientRoles,
                    recipientEmails: rule.recipientEmails,
                });
            }
            await this.prisma.alertRule.update({ where: { id: rule.id }, data: { lastCheckedAt: new Date() } });
            this.logger.log(`Overdue invoice check completed. Found ${overdueReceivables.length} alerts.`);
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to check overdue invoices: ${err.message}`, err.stack);
        }
    }
    async checkMaintenanceDue() {
        this.logger.log('Checking for maintenance due alerts...');
        try {
            const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'MAINTENANCE_DUE', isEnabled: true } });
            if (!rule)
                return;
            const sevenDaysFromNow = new Date();
            sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
            const upcomingMaintenance = await this.prisma.maintenanceSchedule.findMany({
                where: { status: { in: ['SCHEDULED', 'OVERDUE'] }, nextDueAt: { lte: sevenDaysFromNow } },
                include: { machines: true },
                take: 20,
            });
            for (const schedule of upcomingMaintenance) {
                const daysUntil = Math.floor((schedule.nextDueAt.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                await this.triggerAlert({
                    alertType: 'MAINTENANCE_DUE',
                    title: 'Maintenance Due Alert',
                    message: `${schedule.maintenanceType} maintenance for ${schedule.machines.name} (${schedule.machines.machineId}) is ${daysUntil < 0 ? 'overdue by ' + Math.abs(daysUntil) : 'due in ' + daysUntil} days`,
                    severity: daysUntil < 0 ? 'critical' : 'warning',
                    entityType: 'MAINTENANCE_SCHEDULE',
                    entityId: schedule.id,
                    recipientRoles: rule.recipientRoles,
                    recipientEmails: rule.recipientEmails,
                });
            }
            await this.prisma.alertRule.update({ where: { id: rule.id }, data: { lastCheckedAt: new Date() } });
            this.logger.log(`Maintenance check completed. Found ${upcomingMaintenance.length} alerts.`);
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to check maintenance due: ${err.message}`, err.stack);
        }
    }
    async checkFailedQuality(qualityInspectionId) {
        try {
            const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'FAILED_QUALITY', isEnabled: true } });
            if (!rule)
                return;
            const inspection = await this.prisma.qualityInspection.findUnique({
                where: { id: qualityInspectionId },
                include: { coffee_origins: true, receiving_records: { include: { suppliers: true } } },
            });
            if (!inspection || inspection.result !== 'REJECTED')
                return;
            await this.triggerAlert({
                alertType: 'FAILED_QUALITY',
                title: 'Quality Inspection Failed',
                message: `Quality inspection ${inspection.inspectionNo} for ${inspection.coffee_origins.name} from ${inspection.receiving_records.suppliers.name} has failed. Grade: ${inspection.grade || 'N/A'}, Score: ${inspection.overallScore || 'N/A'}`,
                severity: 'critical',
                entityType: 'QUALITY_INSPECTION',
                entityId: inspection.id,
                recipientRoles: rule.recipientRoles,
                recipientEmails: rule.recipientEmails,
            });
            this.logger.log(`Failed quality alert triggered for ${inspection.inspectionNo}`);
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to check quality inspection: ${err.message}`, err.stack);
        }
    }
    async triggerAlertDirect(trigger) {
        return this.triggerAlert(trigger);
    }
    async triggerAlert(trigger) {
        try {
            const rule = await this.prisma.alertRule.findFirst({ where: { alertType: trigger.alertType, isEnabled: true } });
            if (!rule)
                return;
            let emailSent = false;
            let telegramSent = false;
            let notificationCreated = false;
            if (rule.notifyViaEmail && trigger.recipientEmails && trigger.recipientEmails.length > 0) {
                emailSent = await this.sendEmailAlert(trigger);
            }
            if (rule.notifyViaTelegram) {
                telegramSent = await this.sendTelegramAlert(trigger);
            }
            if (rule.notifyInApp && trigger.recipientRoles && trigger.recipientRoles.length > 0) {
                notificationCreated = await this.createInAppNotifications(trigger);
            }
            await this.prisma.alertHistory.create({
                data: {
                    alertRuleId: rule.id,
                    alertType: trigger.alertType,
                    title: trigger.title,
                    message: trigger.message,
                    severity: trigger.severity,
                    entityType: trigger.entityType,
                    entityId: trigger.entityId,
                    emailSent,
                    telegramSent,
                    notificationCreated,
                },
            });
            await this.prisma.alertRule.update({ where: { id: rule.id }, data: { lastTriggeredAt: new Date() } });
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to trigger alert: ${err.message}`, err.stack);
        }
    }
    async sendEmailAlert(trigger) {
        if (!trigger.recipientEmails || trigger.recipientEmails.length === 0)
            return false;
        return this.emailService.sendEmail({
            to: trigger.recipientEmails,
            subject: `[${trigger.severity.toUpperCase()}] ${trigger.title}`,
            html: this.generateEmailTemplate(trigger),
        });
    }
    async sendTelegramAlert(trigger) {
        return this.telegramService.sendAlert(trigger.title, trigger.message, trigger.severity);
    }
    async createInAppNotifications(trigger) {
        if (!trigger.recipientRoles || trigger.recipientRoles.length === 0)
            return false;
        try {
            const users = await this.prisma.user.findMany({
                where: { role: { in: trigger.recipientRoles }, status: 'ACTIVE' },
                select: { id: true },
            });
            if (users.length === 0)
                return false;
            const notificationType = this.mapAlertTypeToNotificationType(trigger.alertType);
            await this.prisma.notification.createMany({
                data: users.map((user) => ({
                    userId: user.id,
                    type: notificationType,
                    title: trigger.title,
                    message: trigger.message,
                    entityType: trigger.entityType,
                    entityId: trigger.entityId,
                })),
            });
            return true;
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to create in-app notifications: ${err.message}`, err.stack);
            return false;
        }
    }
    mapAlertTypeToNotificationType(alertType) {
        const mapping = {
            LOW_STOCK: 'STOCK_ALERT',
            OVERDUE_INVOICE: 'PAYMENT',
            FAILED_QUALITY: 'GENERAL',
            MAINTENANCE_DUE: 'MAINTENANCE',
        };
        return mapping[alertType] || 'GENERAL';
    }
    generateEmailTemplate(trigger) {
        const severityColors = { info: '#3b82f6', warning: '#f59e0b', critical: '#ef4444' };
        const color = severityColors[trigger.severity];
        return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="font-family:Arial,sans-serif;line-height:1.6;color:#333"><div style="max-width:600px;margin:0 auto;padding:20px"><div style="background-color:${color};color:white;padding:20px;border-radius:8px 8px 0 0"><h2 style="margin:0">${trigger.title}</h2></div><div style="background-color:#f9fafb;padding:20px;border-radius:0 0 8px 8px"><div style="margin-bottom:15px"><span style="display:inline-block;padding:4px 12px;border-radius:4px;font-size:12px;font-weight:bold;text-transform:uppercase;background-color:${color};color:white">${trigger.severity}</span></div><div style="margin:20px 0;padding:15px;background-color:white;border-left:4px solid ${color};border-radius:4px"><p style="margin:0">${trigger.message}</p></div></div><div style="margin-top:20px;padding-top:20px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;text-align:center"><p>Flavor ERP - Automated Alert System</p><p>Generated at ${new Date().toLocaleString()}</p></div></div></body></html>`;
    }
};
exports.AlertsService = AlertsService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_10_MINUTES),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertsService.prototype, "checkLowStockAlerts", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_HOUR),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertsService.prototype, "checkOverdueInvoices", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_8AM),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AlertsService.prototype, "checkMaintenanceDue", null);
exports.AlertsService = AlertsService = AlertsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        email_service_1.EmailService,
        telegram_service_1.TelegramService])
], AlertsService);
//# sourceMappingURL=alerts.service.js.map