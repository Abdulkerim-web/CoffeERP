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
var TelegramService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
let TelegramService = TelegramService_1 = class TelegramService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(TelegramService_1.name);
        this.bot = null;
        const token = this.configService.get('TELEGRAM_BOT_TOKEN');
        this.defaultChatId = this.configService.get('TELEGRAM_CHAT_ID');
        if (token && this.defaultChatId) {
            try {
                const TelegramBot = require('node-telegram-bot-api');
                this.bot = new TelegramBot(token, { polling: false });
                this.isEnabled = true;
                this.logger.log('Telegram bot initialized successfully');
            }
            catch (error) {
                const err = error;
                this.logger.error(`Failed to initialize Telegram bot: ${err.message}`, err.stack);
                this.isEnabled = false;
            }
        }
        else {
            this.logger.warn('Telegram bot not configured. Telegram notifications will not be sent.');
            this.isEnabled = false;
        }
    }
    async sendMessage(options) {
        if (!this.isEnabled || !this.bot) {
            this.logger.warn('Telegram bot not configured. Message not sent.');
            return false;
        }
        const chatId = options.chatId || this.defaultChatId;
        if (!chatId) {
            this.logger.error('No chat ID provided or configured');
            return false;
        }
        try {
            await this.bot.sendMessage(chatId, options.message, {
                parse_mode: options.parseMode,
                disable_notification: options.disableNotification || false,
            });
            this.logger.log(`Telegram message sent to chat ${chatId}`);
            return true;
        }
        catch (error) {
            const err = error;
            this.logger.error(`Failed to send Telegram message: ${err.message}`, err.stack);
            return false;
        }
    }
    async sendAlert(title, message, severity = 'info') {
        const emoji = {
            info: 'ℹ️',
            warning: '⚠️',
            critical: '🚨',
        };
        const formattedMessage = `
${emoji[severity]} <b>${title}</b>

${message}

<i>Time: ${new Date().toLocaleString()}</i>
    `.trim();
        return this.sendMessage({
            message: formattedMessage,
            parseMode: 'HTML',
        });
    }
    async sendBulkMessages(messages) {
        let successCount = 0;
        for (const msg of messages) {
            const sent = await this.sendMessage(msg);
            if (sent)
                successCount++;
            await this.delay(100);
        }
        return successCount;
    }
    delay(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    getStatus() {
        return {
            enabled: this.isEnabled,
            configured: this.bot !== null,
        };
    }
};
exports.TelegramService = TelegramService;
exports.TelegramService = TelegramService = TelegramService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], TelegramService);
//# sourceMappingURL=telegram.service.js.map