import { AlertsService } from './alerts.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CreateAlertRuleDto, UpdateAlertRuleDto } from './dto/alerts.dto';
export declare class AlertsController {
    private readonly alertsService;
    private readonly prisma;
    constructor(alertsService: AlertsService, prisma: PrismaService);
    getAllRules(): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isEnabled: boolean;
            recipientEmails: string[];
            alertType: string;
            threshold: number | null;
            checkIntervalMinutes: number;
            notifyViaEmail: boolean;
            notifyViaTelegram: boolean;
            notifyInApp: boolean;
            recipientRoles: string[];
            lastCheckedAt: Date | null;
            lastTriggeredAt: Date | null;
        }[];
        message: string;
    }>;
    getRule(id: string): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isEnabled: boolean;
            recipientEmails: string[];
            alertType: string;
            threshold: number | null;
            checkIntervalMinutes: number;
            notifyViaEmail: boolean;
            notifyViaTelegram: boolean;
            notifyInApp: boolean;
            recipientRoles: string[];
            lastCheckedAt: Date | null;
            lastTriggeredAt: Date | null;
        } | null;
        message: string;
    }>;
    createRule(createDto: CreateAlertRuleDto): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isEnabled: boolean;
            recipientEmails: string[];
            alertType: string;
            threshold: number | null;
            checkIntervalMinutes: number;
            notifyViaEmail: boolean;
            notifyViaTelegram: boolean;
            notifyInApp: boolean;
            recipientRoles: string[];
            lastCheckedAt: Date | null;
            lastTriggeredAt: Date | null;
        };
        message: string;
    }>;
    updateRule(id: string, updateDto: UpdateAlertRuleDto): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            isEnabled: boolean;
            recipientEmails: string[];
            alertType: string;
            threshold: number | null;
            checkIntervalMinutes: number;
            notifyViaEmail: boolean;
            notifyViaTelegram: boolean;
            notifyInApp: boolean;
            recipientRoles: string[];
            lastCheckedAt: Date | null;
            lastTriggeredAt: Date | null;
        };
        message: string;
    }>;
    deleteRule(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    getHistory(query: PaginationDto): Promise<{
        success: boolean;
        data: {
            title: string;
            message: string;
            id: string;
            entityType: string | null;
            entityId: string | null;
            emailSent: boolean;
            alertType: string;
            alertRuleId: string;
            severity: string;
            telegramSent: boolean;
            notificationCreated: boolean;
            triggeredAt: Date;
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
        message: string;
    }>;
    triggerLowStockCheck(): Promise<{
        success: boolean;
        message: string;
    }>;
    triggerOverdueInvoiceCheck(): Promise<{
        success: boolean;
        message: string;
    }>;
    triggerMaintenanceCheck(): Promise<{
        success: boolean;
        message: string;
    }>;
}
