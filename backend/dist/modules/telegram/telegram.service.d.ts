import { ConfigService } from '@nestjs/config';
export interface TelegramMessageOptions {
    chatId?: string;
    message: string;
    parseMode?: 'HTML' | 'Markdown' | 'MarkdownV2';
    disableNotification?: boolean;
}
export declare class TelegramService {
    private readonly configService;
    private readonly logger;
    private bot;
    private readonly defaultChatId;
    private readonly isEnabled;
    constructor(configService: ConfigService);
    sendMessage(options: TelegramMessageOptions): Promise<boolean>;
    sendAlert(title: string, message: string, severity?: 'info' | 'warning' | 'critical'): Promise<boolean>;
    sendBulkMessages(messages: TelegramMessageOptions[]): Promise<number>;
    private delay;
    getStatus(): {
        enabled: boolean;
        configured: boolean;
    };
}
