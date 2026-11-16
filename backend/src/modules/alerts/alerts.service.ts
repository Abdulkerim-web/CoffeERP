import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { TelegramService } from '../telegram/telegram.service';

export interface AlertTrigger {
  alertType: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  entityType?: string;
  entityId?: string;
  recipientRoles?: string[];
  recipientEmails?: string[];
}

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly telegramService: TelegramService,
  ) {}

  @Cron(CronExpression.EVERY_10_MINUTES)
  async checkLowStockAlerts(): Promise<void> {
    this.logger.log('Checking for low stock alerts...');
    try {
      const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'LOW_STOCK', isEnabled: true } });
      if (!rule) return;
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
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to check low stock alerts: ${err.message}`, err.stack);
    }
  }

  @Cron(CronExpression.EVERY_HOUR)
  async checkOverdueInvoices(): Promise<void> {
    this.logger.log('Checking for overdue invoices...');
    try {
      const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'OVERDUE_INVOICE', isEnabled: true } });
      if (!rule) return;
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
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to check overdue invoices: ${err.message}`, err.stack);
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async checkMaintenanceDue(): Promise<void> {
    this.logger.log('Checking for maintenance due alerts...');
    try {
      const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'MAINTENANCE_DUE', isEnabled: true } });
      if (!rule) return;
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
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to check maintenance due: ${err.message}`, err.stack);
    }
  }

  async checkFailedQuality(qualityInspectionId: string): Promise<void> {
    try {
      const rule = await this.prisma.alertRule.findFirst({ where: { alertType: 'FAILED_QUALITY', isEnabled: true } });
      if (!rule) return;
      const inspection = await this.prisma.qualityInspection.findUnique({
        where: { id: qualityInspectionId },
        include: { coffee_origins: true, receiving_records: { include: { suppliers: true } } },
      });
      if (!inspection || inspection.result !== 'REJECTED') return;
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
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to check quality inspection: ${err.message}`, err.stack);
    }
  }

  async triggerAlertDirect(trigger: AlertTrigger): Promise<void> {
    return this.triggerAlert(trigger);
  }

  private async triggerAlert(trigger: AlertTrigger): Promise<void> {
    try {
      const rule = await this.prisma.alertRule.findFirst({ where: { alertType: trigger.alertType, isEnabled: true } });
      if (!rule) return;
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
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to trigger alert: ${err.message}`, err.stack);
    }
  }

  private async sendEmailAlert(trigger: AlertTrigger): Promise<boolean> {
    if (!trigger.recipientEmails || trigger.recipientEmails.length === 0) return false;
    return this.emailService.sendEmail({
      to: trigger.recipientEmails,
      subject: `[${trigger.severity.toUpperCase()}] ${trigger.title}`,
      html: this.generateEmailTemplate(trigger),
    });
  }

  private async sendTelegramAlert(trigger: AlertTrigger): Promise<boolean> {
    return this.telegramService.sendAlert(trigger.title, trigger.message, trigger.severity);
  }

  private async createInAppNotifications(trigger: AlertTrigger): Promise<boolean> {
    if (!trigger.recipientRoles || trigger.recipientRoles.length === 0) return false;
    try {
      const users = await this.prisma.user.findMany({
        where: { role: { in: trigger.recipientRoles as any }, status: 'ACTIVE' },
        select: { id: true },
      });
      if (users.length === 0) return false;
      const notificationType = this.mapAlertTypeToNotificationType(trigger.alertType);
      await this.prisma.notification.createMany({
        data: users.map((user) => ({
          userId: user.id,
          type: notificationType as any,
          title: trigger.title,
          message: trigger.message,
          entityType: trigger.entityType,
          entityId: trigger.entityId,
        })),
      });
      return true;
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Failed to create in-app notifications: ${err.message}`, err.stack);
      return false;
    }
  }

  private mapAlertTypeToNotificationType(alertType: string): string {
    const mapping: Record<string, string> = {
      LOW_STOCK: 'STOCK_ALERT',
      OVERDUE_INVOICE: 'PAYMENT',
      FAILED_QUALITY: 'GENERAL',
      MAINTENANCE_DUE: 'MAINTENANCE',
    };
    return mapping[alertType] || 'GENERAL';
  }

  private generateEmailTemplate(trigger: AlertTrigger): string {
    const severityColors = { info: '#3b82f6', warning: '#f59e0b', critical: '#ef4444' };
    const color = severityColors[trigger.severity];
    return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="font-family:Arial,sans-serif;line-height:1.6;color:#333"><div style="max-width:600px;margin:0 auto;padding:20px"><div style="background-color:${color};color:white;padding:20px;border-radius:8px 8px 0 0"><h2 style="margin:0">${trigger.title}</h2></div><div style="background-color:#f9fafb;padding:20px;border-radius:0 0 8px 8px"><div style="margin-bottom:15px"><span style="display:inline-block;padding:4px 12px;border-radius:4px;font-size:12px;font-weight:bold;text-transform:uppercase;background-color:${color};color:white">${trigger.severity}</span></div><div style="margin:20px 0;padding:15px;background-color:white;border-left:4px solid ${color};border-radius:4px"><p style="margin:0">${trigger.message}</p></div></div><div style="margin-top:20px;padding-top:20px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;text-align:center"><p>Flavor ERP - Automated Alert System</p><p>Generated at ${new Date().toLocaleString()}</p></div></div></body></html>`;
  }
}
