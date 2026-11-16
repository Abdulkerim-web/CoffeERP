import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface TelegramMessageOptions {
  chatId?: string;
  message: string;
  parseMode?: 'HTML' | 'Markdown' | 'MarkdownV2';
  disableNotification?: boolean;
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private bot: any = null;
  private readonly defaultChatId: string | undefined;
  private readonly isEnabled: boolean;

  constructor(private readonly configService: ConfigService) {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    this.defaultChatId = this.configService.get<string>('TELEGRAM_CHAT_ID');

    if (token && this.defaultChatId) {
      try {
        // Dynamic import to avoid TypeScript issues
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const TelegramBot = require('node-telegram-bot-api');
        this.bot = new TelegramBot(token, { polling: false });
        this.isEnabled = true;
        this.logger.log('Telegram bot initialized successfully');
      } catch (error) {
        const err = error as Error;
        this.logger.error(
          `Failed to initialize Telegram bot: ${err.message}`,
          err.stack,
        );
        this.isEnabled = false;
      }
    } else {
      this.logger.warn(
        'Telegram bot not configured. Telegram notifications will not be sent.',
      );
      this.isEnabled = false;
    }
  }

  async sendMessage(options: TelegramMessageOptions): Promise<boolean> {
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
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to send Telegram message: ${err.message}`,
        err.stack,
      );
      return false;
    }
  }

  async sendAlert(
    title: string,
    message: string,
    severity: 'info' | 'warning' | 'critical' = 'info',
  ): Promise<boolean> {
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

  async sendBulkMessages(messages: TelegramMessageOptions[]): Promise<number> {
    let successCount = 0;
    for (const msg of messages) {
      const sent = await this.sendMessage(msg);
      if (sent) successCount++;
      // Add small delay to avoid rate limiting
      await this.delay(100);
    }
    return successCount;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  getStatus(): { enabled: boolean; configured: boolean } {
    return {
      enabled: this.isEnabled,
      configured: this.bot !== null,
    };
  }
}
