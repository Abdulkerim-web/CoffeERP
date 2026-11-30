import { ConfigService } from '@nestjs/config';
import type Mail from 'nodemailer/lib/mailer';
export interface EmailOptions {
    to: string | string[];
    subject: string;
    html: string;
    text?: string;
    attachments?: Mail.Attachment[];
}
export declare class EmailService {
    private readonly configService;
    private readonly logger;
    private transporter;
    private readonly fromName;
    private readonly fromEmail;
    constructor(configService: ConfigService);
    private initializeTransporter;
    sendEmail(options: EmailOptions): Promise<boolean>;
    sendBulkEmails(emails: EmailOptions[]): Promise<number>;
    private stripHtml;
    verifyConnection(): Promise<boolean>;
}
