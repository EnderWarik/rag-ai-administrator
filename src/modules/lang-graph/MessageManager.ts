// src/modules/lang-graph/EnhancedMessageManager.ts
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {AIMessage, HumanMessage} from "@langchain/core/messages";
import {RunnableConfig} from "@langchain/core/runnables";
import {Logger} from "@/modules/logger/Logger";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {traceable} from "langsmith/traceable";
import * as process from "node:process";
import {CompiledStateGraph} from "@langchain/langgraph";


export default class MessageManager {
    graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>;
    private inputAdapters: Map<string, IInputMessageAdapter> = new Map();
    private logger: Logger;
    private isShuttingDown = false;

    constructor(graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>) {
        this.logger = createLogger("MessageManager");
        this.graphPromise = graphPromise
    }

    async _processWithAI(message: IMessage): Promise<string | void> {
        if (!this.graphPromise) {
            await this.sendErrorMessage(message, 'AI сервис не инициализирован');
            return;
        }

        try {
            const app = await this.graphPromise;
            const contextKey = `${message.platform}:${message.userId}`;

            // Создаем человеческое сообщение
            const humanMessage = new HumanMessage({
                content: message.content,
            });

            // Конфигурация для LangGraph с информацией о пользователе
            const config: RunnableConfig = {
                configurable: {
                    thread_id: contextKey,
                },
            };

            this.logger.debug("Запуск графа обработки");

            const result = await app.invoke({
                messages: [humanMessage],
                userId: message.userId,
                platform: message.platform
            }, config);

            const responseMessages = result.messages;
            if (responseMessages && responseMessages.length > 0) {
                const lastMessage = responseMessages[responseMessages.length - 1];

                if (lastMessage instanceof AIMessage) {
                    const responseText = lastMessage.content as string;
                    this.logger.debug("Ответ AI с памятью", {
                        response: responseText,
                        hasMemoryContext: !!result.memoryContext,
                        hasSummary: !!result.summary
                    });

                    await this.sendMessage(message, responseText);
                    return responseText;
                }
            }

        } catch (error) {
            this.logger.error("Ошибка при обращении к AI сервису с памятью", error as Error);
            await this.sendErrorMessage(message, 'Ошибка при обращении к AI сервису');
        }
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

    private createInvokeTracing(message: IMessage) {
        return traceable(
            async (message: IMessage) => {
                return await this._processWithAI(message);
            },
            {
                name: "langgraph_invoke",
                project_name: process.env.LANGSMITH_PROJECT,
                tags: [
                    "langgraph",
                    "memory",
                    message.platform,
                    `user-${message.userId}`,
                    message.content.length > 100 ? "long-message" : "short-message",
                ],
                metadata: {
                    thread_id: message.userId,
                    user_id: message.userId,
                    platform: message.platform,
                    chat_id: message.chatId,
                    message_length: message.content.length,
                    word_count: message.content.split(" ").length,
                    has_question: message.content.includes("?"),
                    timestamp: new Date().toISOString(),
                    service: "langgraph",
                    version: "1.0.0"
                }
            }
        );
    }

    private async handleMessage(message: IMessage): Promise<void> {
        if (this.isShuttingDown) return;

        try {
            this.logger.debug(`Новое сообщение от ${message.userId} с поддержкой памяти`, {
                platform: message.platform,
                content: message.content,
                userId: message.userId
            });

            const invokeWithTracing = this.createInvokeTracing(message);
            await invokeWithTracing(message);
        } catch (error) {
            this.logger.error("Ошибка обработки сообщения", error as Error);
            await this.sendErrorMessage(message, 'Произошла ошибка при обработке сообщения.');
        }
    }

    private async sendMessage(originalMessage: IMessage, content: string): Promise<void> {
        const adapter = this.inputAdapters.get(originalMessage.platform);

        if (!adapter) {
            this.logger.error(`Не найден адаптер для ${originalMessage.platform}`);
            return;
        }

        await adapter.sendMessage(originalMessage.chatId, content);
    }

    private async sendErrorMessage(originalMessage: IMessage, error: string): Promise<void> {
        await this.sendMessage(originalMessage, `${error}`);
    }
}