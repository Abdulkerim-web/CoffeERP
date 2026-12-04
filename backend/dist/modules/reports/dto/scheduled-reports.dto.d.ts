export declare class CreateScheduledReportDto {
    name: string;
    reportType: string;
    description?: string;
    schedule: string;
    isEnabled?: boolean;
    recipientEmails: string[];
}
export declare class UpdateScheduledReportDto {
    name?: string;
    reportType?: string;
    description?: string;
    schedule?: string;
    isEnabled?: boolean;
    recipientEmails?: string[];
}
