import {Telegraf} from 'telegraf';
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage, MessageEnum} from "@/modules/adapters/interfaces/IMessage";
import {Logger} from "@/modules/logger/Logger";
import {v4 as uuidv4} from 'uuid';
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {DomainEvents} from "@/modules/events/DomainEvents";
import {UserService} from "@/modules/db/services/user/UserService";
import {AIMessage} from "@langchain/core/messages";
import {MemoryManager} from "@/modules/memory/MemoryManager";

export class TelegramAdapter implements IInputMessageAdapter {
    public readonly platform = 'telegram';
    public logger: Logger;

    private bot: Telegraf;
    private messageHandler?: (message: IMessage) => Promise<void>;
    private isRunning = false;
    private launchPromise?: Promise<void>;
    private memoryManager: MemoryManager;

    constructor(token: string, memoryManager: MemoryManager) {
        this.logger = LoggerFactory.createWithAdminNotifier("TelegramAdapter");
        this.memoryManager = memoryManager
        this.bot = new Telegraf(token);
        this.setupHandlers();

        DomainEvents.subscribe("OperatorReply", async ({telegramChatId, text}) => {

            //todo: выпилить этр
            const userService = new UserService();
            const user = await userService.findUser({
                platform: this.platform,
                telegramChatId: telegramChatId,
            });

            //todo: выпилить это

            await this.memoryManager.saveMessage(
                user?.id,
                user?.platform,
                new AIMessage(text)
            );
            await this.sendMessage(telegramChatId, `👨‍💼 Оператор: ${text}`);
        });
    }

    async start(): Promise<void> {
        if (this.isRunning) {
            this.logger.info("[start] TelegramAdapter уже запущен");
            return;
        }

        try {
            // Запускаем бота в фоне
            this.launchPromise = this.bot.launch();

            // Даем небольшую задержку для инициализации
            await new Promise(resolve => setTimeout(resolve, 100));

            this.isRunning = true;
            this.logger.info("[start] TelegramAdapter успешно запущен");

            // Обрабатываем ошибки launch в фоне
            this.launchPromise.catch((error) => {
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

    async sendMessage(chatId: number, content: string, options?: any): Promise<void> {
        if (!this.isRunning) {
            this.logger.warn("[sendMessage] Невозможно отправить сообщение, адаптер не запущен");
            return;
        }

        try {
            await this.bot.telegram.sendMessage(chatId, content);
            this.logger.debug(`[sendMessage] Сообщение отправлено в чат ${chatId}`);
        } catch (error) {
            this.logger.error(`[sendMessage] Ошибка отправки сообщения в чат ${chatId}`, error as Error);
        }
    }

    onMessage(handler: (message: IMessage) => Promise<void>): void {
        this.messageHandler = handler;
    }

    private setupHandlers(): void {
        this.bot.on('text', async (ctx) => {
            const unifiedMessage: IMessage = {
                id: uuidv4(),
                platform: this.platform,
                type: MessageEnum.TEXT,
                userId: ctx.from.id.toString(),
                chatId: ctx.chat.id.toString(),
                content: ctx.message.text,
                timeSend: new Date(),
                metadata: {
                    userName: ctx.from.username,
                    fullName: (ctx.from.first_name + ctx.from.last_name) || 'Аноним',
                    isGroup: ctx.chat.type !== 'private'
                }
            };

            this.logger.debug(`[handleMessage] Получено сообщение от ${ctx.from.first_name}: ${ctx.message.text}`);

            if (this.messageHandler) {
                try {
                    await this.messageHandler(unifiedMessage);
                } catch (error) {
                    this.logger.error("Ошибка обработки сообщения:", error as Error);
                }
            }
        });

        this.bot.catch((error) => {
            this.logger.error("[bot.catch] Ошибка в боте", error as Error);
        });
    }

}