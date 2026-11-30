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
var EmailService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const nodemailer = require("nodemailer");
let EmailService = EmailService_1 = class EmailService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(EmailService_1.name);
        this.fromName = this.configService.get('SMTP_FROM_NAME', 'Coffee Roasting ERP');
        this.fromEmail = this.configService.get('SMTP_FROM_EMAIL', 'noreply@coffeeerp.com');
        this.initializeTransporter();
    }
    initializeTransporter() {
        const host = this.configService.get('SMTP_HOST');
        const port = this.configService.get('SMTP_PORT', 587);
        const secure = this.configService.get('SMTP_SECURE') === 'true';
        const user = this.configService.get('SMTP_USER');
        const pass = this.configService.get('SMTP_PASSWORD');
        if (!host || !user || !pass) {
            this.logger.warn('Email service not configured. Emails will not be sent.');
            return;
        }
        this.transporter = nodemailer.createTransport({
            host,
            port,
            secure,
            auth: {
                user,
                pass,
            },
        });
        this.logger.log('Email service initialized successfully');
    }
    async sendEmail(options) {
        if (!this.transporter) {
            this.logger.warn('Email service not configured. Email not sent.');
            return false;
        }
        try {
            const mailOptions = {
                from: `"${this.fromName}" <${this.fromEmail}>`,
                to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
                subject: options.subject,
                html: options.html,
                text: options.text || this.stripHtml(options.html),
                attachments: options.attachments,
            };
            await this.transporter.sendMail(mailOptions);
            this.logger.log(`Email sent successfully to ${options.to}`);
            return true;
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to send email: ${err.message}`, err.stack);
            return false;
        }
    }
    async sendBulkEmails(emails) {
        let successCount = 0;
        for (const email of emails) {
            const sent = await this.sendEmail(email);
            if (sent)
                successCount++;
        }
        return successCount;
    }
    stripHtml(html) {
        return html.replace(/<[^>]*>/g, '').trim();
    }
    async verifyConnection() {
        if (!this.transporter) {
            return false;
        }
        try {
            await this.transporter.verify();
            this.logger.log('Email service connection verified');
            return true;
        }
        catch (error) {
            const err = error;
            this.logger.error(`Email service connection failed: ${err.message}`, err.stack);
            return false;
        }
    }
};
exports.EmailService = EmailService;
exports.EmailService = EmailService = EmailService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], EmailService);
//# sourceMappingURL=email.service.js.map