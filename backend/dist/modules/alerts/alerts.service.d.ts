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
export declare class AlertsService {
    private readonly prisma;
    private readonly emailService;
    private readonly telegramService;
    private readonly logger;
    constructor(prisma: PrismaService, emailService: EmailService, telegramService: TelegramService);
    checkLowStockAlerts(): Promise<void>;
    checkOverdueInvoices(): Promise<void>;
    checkMaintenanceDue(): Promise<void>;
    checkFailedQuality(qualityInspectionId: string): Promise<void>;
    triggerAlertDirect(trigger: AlertTrigger): Promise<void>;
    private triggerAlert;
    private sendEmailAlert;
    private sendTelegramAlert;
    private createInAppNotifications;
    private mapAlertTypeToNotificationType;
    private generateEmailTemplate;
}
