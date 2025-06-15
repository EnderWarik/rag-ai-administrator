import * as readline from "readline";
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {v4 as uuidv4} from 'uuid';
import {IMessage, MessageEnum} from "@/modules/adapters/interfaces/IMessage";
import {Logger} from "@/modules/logger/Logger";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class ConsoleAdapter implements IInputMessageAdapter {
    platform = 'console';
    logger: Logger
    private rl: readline.Interface | null = null;
    private messageHandler?: (message: IMessage) => Promise<void>;
    private isRunning = false;
    private currentUserId = 'console-user';

    constructor() {
        this.logger = LoggerFactory.createWithAdminNotifier("ConsoleAdapter");
    }

    async start(): Promise<void> {
        if (this.isRunning) {
            this.logger.info("[start] ConsoleAdapter уже запущен");
            return;
        }

        this.rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
            prompt: '\x1b[36mUser>\x1b[0m '
        });

        this.isRunning = true;
        this.listen();
        this.logger.debug("[start] ConsoleAdapter успешно запущен");
    }

    async stop(): Promise<void> {
        if (!this.isRunning) {
            this.logger.debug("[stop] ConsoleAdapter не запущен");
            return;
        }

        this.isRunning = false;

        if (this.rl) {
            this.rl.close();
            this.rl = null;
        }

        this.logger.info("[stop] ConsoleAdapter успешно остановлен");
    }

    async sendMessage(chatId: string, content: string, options?: any): Promise<void> {
        if (!this.isRunning) {
            this.logger.info("[sendMessage] Невозможно отправить сообщение, адаптер не запущен");
            return;
        }

        const timestamp = new Date().toLocaleTimeString();
        console.log(`\n\x1b[32m[${timestamp}] Bot>\x1b[0m ${content}`);

    }

    onMessage(handler: (message: IMessage) => Promise<void>): void {
        this.messageHandler = handler;
    }

    private listen(): void {
        if (!this.rl || !this.isRunning) return;

        this.rl.prompt();

        this.rl.on('line', async (input) => {
            if (!this.isRunning || !this.rl) return;

            const trimmedInput = input.trim();

            if (!trimmedInput) {
                this.rl.prompt();
                return;
            }

            const unifiedMessage: IMessage = {
                id: uuidv4(),
                type: MessageEnum.TEXT,
                platform: 'console',
                userId: this.currentUserId,
                chatId: 'console-chat',
                content: trimmedInput,
                timeSend: new Date(),
                metadata: {
                    userName: this.currentUserId,
                    isGroup: false
                }
            };

            if (this.messageHandler) {
                try {
                    await this.messageHandler(unifiedMessage);
                } catch (error) {
                    this.logger.error("Ошибка обработки сообщения:", error as Error);
                }
            }

            if (this.isRunning && this.rl) {
                this.rl.prompt();
            }
        });

        this.rl.on('close', () => {
            if (this.isRunning) {
                this.stop();
            }
        });

    }
}
