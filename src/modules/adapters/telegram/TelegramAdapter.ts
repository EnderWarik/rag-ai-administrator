import {Telegraf} from 'telegraf';
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {Logger} from "@/modules/logger/Logger";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class TelegramAdapter implements IInputMessageAdapter {
    public readonly platform = 'telegram';
    public logger: Logger;
    bot: Telegraf;
    private isRunning = false;

    constructor(token: string) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.bot = new Telegraf(token);
        this.setupHandlers();

        // DomainEvents.subscribe("OperatorReply", async ({user, text}) => {
        //     if (user.platform !== PlatformEnum.TELEGRAM) return
        //     //todo: выпилить это
        //     await this.memoryManager.saveMessage(
        //         user?.id,
        //         user?.platform,
        //         new AIMessage(text)
        //     );
        //     await this.sendMessage(user.telegramChatId, `${text}`);
        // });
    }

    async start(): Promise<void> {
        if (this.isRunning) {
            this.logger.info("[start] TelegramAdapter уже запущен");
            return;
        }

        try {
            const promiseBot = this.bot.launch();

            await new Promise(resolve => setTimeout(resolve, 100));

            this.isRunning = true;
            this.logger.info("[start] TelegramAdapter успешно запущен");

            promiseBot.catch((error) => {
                this.logger.error("[launch] Ошибка в процессе polling", error as Error);
                this.isRunning = false;
            });

        } catch (error) {
            this.logger.error("[start] Ошибка запуска TelegramAdapter", error as Error);
            throw error;
        }
    }

    async stop(): Promise<void> {
        if (!this.isRunning) {
            this.logger.debug("[stop] TelegramAdapter не запущен");
            return;
        }

        this.isRunning = false;
        this.bot.stop('SIGINT');
        this.logger.info("[stop] TelegramAdapter успешно остановлен");
    }

    async sendMessage(userId: number, content: string, options?: any): Promise<void> {
        if (!this.isRunning) {
            this.logger.warn("[sendMessage] Невозможно отправить сообщение, адаптер не запущен");
            return;
        }

        try {
            await this.bot.telegram.sendMessage(userId, content);
            this.logger.debug(`[sendMessage] Сообщение отправлено в чат ${userId}`);
        } catch (error) {
            this.logger.error(`[sendMessage] Ошибка отправки сообщения в чат ${userId}`, error as Error);
        }
    }

    private setupHandlers(): void {

        this.bot.catch((error) => {
            this.logger.error("[bot.catch] Ошибка в боте", error as Error);
        });
    }

}