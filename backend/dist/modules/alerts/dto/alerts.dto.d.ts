export declare class CreateAlertRuleDto {
    name: string;
    alertType: string;
    description?: string;
    isEnabled?: boolean;
    threshold?: number;
    checkIntervalMinutes?: number;
    notifyViaEmail?: boolean;
    notifyViaTelegram?: boolean;
    notifyInApp?: boolean;
    recipientRoles?: string[];
    recipientEmails?: string[];
}
export declare class UpdateAlertRuleDto {
    name?: string;
    alertType?: string;
    description?: string;
    isEnabled?: boolean;
    threshold?: number;
    checkIntervalMinutes?: number;
    notifyViaEmail?: boolean;
    notifyViaTelegram?: boolean;
    notifyInApp?: boolean;
    recipientRoles?: string[];
    recipientEmails?: string[];
}
