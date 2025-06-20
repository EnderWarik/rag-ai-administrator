import {Telegraf} from 'telegraf';
import {DomainEvents} from '@/modules/events/DomainEvents';
import {LoggerFactory} from '@/modules/logger/LoggerFactory';
import {ChatAction} from 'telegraf/typings/core/types/typegram';

export class TypingIndicatorManager {
    private bot: Telegraf;
    private typingInterval: NodeJS.Timeout | null = null;
    private logger = LoggerFactory.create(this.constructor.name);

    constructor(bot: Telegraf) {
        this.bot = bot;
        this.subscribeEvents();
    }

    public start(chatId: string, action: ChatAction = 'typing'): void {
        if (this.typingInterval) {
            this.logger.warn('TypingIndicator уже запущен');
            return;
        }

        this.logger.info(`Запуск индикатора ${action} для чата ${chatId}`);
        this.bot.telegram.sendChatAction(chatId, action).catch(err =>
            this.logger.error('Ошибка sendChatAction', err)
        );
        this.typingInterval = setInterval(() => {
            this.bot.telegram.sendChatAction(chatId, action).catch(err =>
                this.logger.error('Ошибка sendChatAction', err)
            );
        }, 4000);
    }

    public stop(chatId: string,): void {
        if (!this.typingInterval) {
            this.logger.warn('TypingIndicator не запущен');
            return;
        }
        clearInterval(this.typingInterval);
        this.typingInterval = null;
        this.logger.info(`Индикатор печати остановлен для чата ${chatId}`);
    }

    private subscribeEvents(): void {
        DomainEvents.subscribe('ReceiveMessage', ({user}) => this.start(user.chatId));
        DomainEvents.subscribe('ResponseMessage', ({user}) => this.stop(user.chatId));
    }
}
