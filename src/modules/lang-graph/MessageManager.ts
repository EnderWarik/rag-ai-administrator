import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {AIMessage, BaseMessage, HumanMessage} from "@langchain/core/messages";
import {RunnableConfig} from "@langchain/core/runnables";
import {Logger} from "@/modules/logger/Logger";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";


export default class MessageManager {
    graphPromise: Promise<any> | null = null;
    private inputAdapters: Map<string, IInputMessageAdapter> = new Map();
    private logger: Logger
    private userContexts: Map<string, BaseMessage[]> = new Map();
    private isShuttingDown = false;

    constructor(graphPromise: Promise<any>) {
        this.logger = createLogger("MessageManager");
        this.graphPromise = graphPromise
    }


    async startAll(): Promise<void> {
        const startPromises = Array.from(this.inputAdapters.values()).map(adapter =>
            adapter.start().catch(err =>
                this.logger.error(`Ошибка запуска ${adapter.platform}:`, err)
            )
        );
        await Promise.all(startPromises);
    }

    async stopAll(): Promise<void> {
        this.isShuttingDown = true;
        const stopPromises = Array.from(this.inputAdapters.values()).map(adapter =>
            adapter.stop().catch(err =>
                this.logger.error(`Ошибка остановки ${adapter.platform}:`, err)
            )
        );
        await Promise.all(stopPromises);
    }

    registerInputAdapter(adapter: IInputMessageAdapter): void {
        this.inputAdapters.set(adapter.platform, adapter);
        adapter.onMessage(this.handleMessage.bind(this));
    }


    private async handleMessage(message: IMessage): Promise<void> {
        if (this.isShuttingDown) return;

        try {
            this.logger.info(`📨 Новое сообщение от ${message.userId}`, {
                platform: message.platform,
                content: message.content
            });

            await this.processWithAI(message);
        } catch (error) {
            this.logger.error("❌ Ошибка обработки сообщения", error as Error);
            await this.sendErrorMessage(message, 'Произошла ошибка при обработке сообщения.');
        }
    }

    private async processWithAI(message: IMessage): Promise<void> {
        if (!this.graphPromise) {
            await this.sendErrorMessage(message, 'AI сервис не инициализирован');
            return;
        }

        try {
            const app = await this.graphPromise;

            const contextKey = `${message.platform}:${message.userId}`;
            let messages = this.userContexts.get(contextKey) || [];

            const humanMessage = new HumanMessage({
                content: message.content,
            });
            messages.push(humanMessage);

            // Ограничиваем контекст
            if (messages.length > 10) {
                messages = messages.slice(-10);
            }

            const config: RunnableConfig = {
                configurable: {
                    thread_id: contextKey,
                }
            };

            this.logger.debug("🚀 Запуск графа обработки");
            const result = await app.invoke({messages}, config);

            const responseMessages = result.messages;
            if (responseMessages && responseMessages.length > 0) {
                const lastMessage = responseMessages[responseMessages.length - 1];

                if (lastMessage instanceof AIMessage) {
                    messages.push(lastMessage);
                    this.userContexts.set(contextKey, messages);

                    const responseText = lastMessage.content as string;
                    this.logger.info("🤖 Ответ AI", {response: responseText.substring(0, 100) + '...'});

                    await this.sendMessage(message, responseText);
                }
            }

        } catch (error) {
            this.logger.error("❌ Ошибка при обращении к AI сервису", error as Error);
            await this.sendErrorMessage(message, 'Ошибка при обращении к AI сервису');
        }
    }

    private async sendMessage(originalMessage: IMessage, content: string): Promise<void> {
        const adapter = this.inputAdapters.get(originalMessage.platform);

        if (!adapter) {
            this.logger.error(`❌ Не найден адаптер для ${originalMessage.platform}`);
            return;
        }

        await adapter.sendMessage(originalMessage.chatId, content);
    }

    private async sendErrorMessage(originalMessage: IMessage, error: string): Promise<void> {
        await this.sendMessage(originalMessage, `❌ ${error}`);
    }

}