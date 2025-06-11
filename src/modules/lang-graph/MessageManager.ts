import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {AIMessage, HumanMessage} from "@langchain/core/messages";
import {RunnableConfig} from "@langchain/core/runnables";
import {Logger} from "@/modules/logger/Logger";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {traceable} from "langsmith/traceable";
import * as process from "node:process";
import {CompiledStateGraph} from "@langchain/langgraph";
import {TelegramAdminService} from "@/modules/adapters/telegram/TelegramAdminService";

export default class MessageManager {
    graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>;
    private inputAdapters: Map<string, IInputMessageAdapter> = new Map();
    private logger: Logger;
    private isShuttingDown = false;
    private telegramAdmin?: TelegramAdminService;

    constructor(
        graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>,
        telegramAdmin?: TelegramAdminService
    ) {
        this.logger = createLogger("MessageManager");
        this.graphPromise = graphPromise;
        this.telegramAdmin = telegramAdmin;
    }

    async _processWithAI(message: IMessage): Promise<string | void> {
        if (!this.graphPromise) {
            await this.sendErrorMessage(message, 'AI сервис не инициализирован');
            return;
        }

        // Проверяем, должен ли пользователь обрабатываться AI или оператором
        if (this.telegramAdmin?.isUserWaitingForOperator(message.userId, message.platform)) {
            this.logger.info(`Пользователь ${message.userId} ожидает оператора, AI обработка пропущена`);

            // Логируем в Telegram что сообщение ожидает оператора
            await this.telegramAdmin.logTechnicalInfo(
                message.userId,
                message.platform,
                'operator_pending',
                {message: 'Сообщение ожидает обработки оператором'}
            );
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

            // Логируем начало обработки AI
            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    message.userId,
                    message.platform,
                    'ai_processing_started',
                    {message: 'Начата обработка сообщения AI'}
                );
            }

            const result = await app.invoke({
                currentHumanMessage: humanMessage,
                userId: message.userId,
                platform: message.platform
            }, config);

            // Логируем техническую информацию о результате
            if (this.telegramAdmin) {
                // Логируем суммаризацию если есть
                if (result.summary) {
                    await this.telegramAdmin.logTechnicalInfo(
                        message.userId,
                        message.platform,
                        'summarization',
                        {summary: result.summary}
                    );
                }

                // Логируем контекст памяти если есть
                if (result.memoryContext) {
                    await this.telegramAdmin.logTechnicalInfo(
                        message.userId,
                        message.platform,
                        'memory_context',
                        {context: result.memoryContext}
                    );
                }

                // Логируем завершение обработки
                await this.telegramAdmin.logTechnicalInfo(
                    message.userId,
                    message.platform,
                    'ai_processing_completed',
                    {
                        message: 'AI обработка завершена',
                        hasResponse: !!(result.messages && result.messages.length > 0),
                        messageCount: result.messages?.length || 0
                    }
                );
            }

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
            } else {
                // Если нет ответа от AI
                if (this.telegramAdmin) {
                    await this.telegramAdmin.logTechnicalInfo(
                        message.userId,
                        message.platform,
                        'ai_no_response',
                        {message: 'AI не сгенерировал ответ'}
                    );
                }
            }

        } catch (error) {
            this.logger.error("Ошибка при обращении к AI сервису с памятью", error as Error);

            // Логируем ошибку в Telegram
            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    message.userId,
                    message.platform,
                    'error',
                    {
                        error: error.message,
                        stack: error.stack,
                        stage: 'ai_processing'
                    }
                );
            }

            await this.sendErrorMessage(message, 'Ошибка при обращении к AI сервису');
        }
    }

    async startAll(): Promise<void> {
        // Запускаем Telegram Admin Service если он есть
        if (this.telegramAdmin) {
            try {
                await this.telegramAdmin.start();
                this.logger.info('Telegram Admin Service запущен');
            } catch (error) {
                this.logger.error('Ошибка запуска Telegram Admin Service:', error as Error);
            }
        }

        // Запускаем все адаптеры
        const startPromises = Array.from(this.inputAdapters.values()).map(adapter =>
            adapter.start().catch(err =>
                this.logger.error(`Ошибка запуска ${adapter.platform}:`, err)
            )
        );
        await Promise.all(startPromises);

        // Уведомляем о запуске всех сервисов
        if (this.telegramAdmin) {
            const stats = this.telegramAdmin.getStats();
            await this.telegramAdmin.logTechnicalInfo(
                'system',
                'message_manager',
                'startup',
                {
                    message: 'MessageManager запущен',
                    adaptersCount: this.inputAdapters.size,
                    adapters: Array.from(this.inputAdapters.keys()),
                    stats
                }
            );
        }
    }

    async stopAll(): Promise<void> {
        this.isShuttingDown = true;

        // Останавливаем все адаптеры
        const stopPromises = Array.from(this.inputAdapters.values()).map(adapter =>
            adapter.stop().catch(err =>
                this.logger.error(`Ошибка остановки ${adapter.platform}:`, err)
            )
        );
        await Promise.all(stopPromises);

        // Останавливаем Telegram Admin Service
        if (this.telegramAdmin) {
            try {
                await this.telegramAdmin.logTechnicalInfo(
                    'system',
                    'message_manager',
                    'shutdown',
                    {message: 'MessageManager останавливается'}
                );

                await this.telegramAdmin.stop();
                this.logger.info('Telegram Admin Service остановлен');
            } catch (error) {
                this.logger.error('Ошибка остановки Telegram Admin Service:', error as Error);
            }
        }
    }

    registerInputAdapter(adapter: IInputMessageAdapter): void {
        this.inputAdapters.set(adapter.platform, adapter);
        adapter.onMessage(this.handleMessage.bind(this));

        this.logger.info(`Зарегистрирован адаптер: ${adapter.platform}`);

        // Логируем регистрацию адаптера
        if (this.telegramAdmin) {
            this.telegramAdmin.logTechnicalInfo(
                'system',
                'message_manager',
                'adapter_registered',
                {
                    platform: adapter.platform,
                    totalAdapters: this.inputAdapters.size
                }
            ).catch(error => {
                this.logger.error('Ошибка логирования регистрации адаптера:', error);
            });
        }
    }

    /**
     * Переключает пользователя в режим оператора
     */
    async switchUserToOperator(userId: string, platform: string): Promise<void> {
        if (this.telegramAdmin) {
            await this.telegramAdmin.switchToOperatorMode(userId, platform);
            this.logger.info(`Пользователь ${userId} (${platform}) переключен в режим оператора`);
        }
    }

    /**
     * Переключает пользователя в AI режим
     */
    async switchUserToAI(userId: string, platform: string): Promise<void> {
        if (this.telegramAdmin) {
            await this.telegramAdmin.switchToAIMode(userId, platform);
            this.logger.info(`Пользователь ${userId} (${platform}) переключен в AI режим`);
        }
    }

    /**
     * Отправляет сообщение от оператора пользователю
     */
    async sendOperatorMessage(userId: string, platform: string, message: string): Promise<void> {
        const adapter = this.inputAdapters.get(platform);
        if (!adapter) {
            this.logger.error(`Адаптер для платформы ${platform} не найден`);
            return;
        }

        try {
            await adapter.sendMessage(userId, `👨‍💼 Оператор: ${message}`);

            // Логируем сообщение оператора
            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    userId,
                    platform,
                    'operator_message',
                    {message: `Оператор отправил: ${message}`}
                );
            }

            this.logger.info(`Сообщение от оператора отправлено пользователю ${userId} (${platform})`);
        } catch (error) {
            this.logger.error(`Ошибка отправки сообщения оператора пользователю ${userId}:`, error as Error);

            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    userId,
                    platform,
                    'error',
                    {error: `Ошибка отправки сообщения оператора: ${error.message}`}
                );
            }
        }
    }

    /**
     * Получает статистику системы
     */
    getSystemStats() {
        const stats = {
            adapters: this.inputAdapters.size,
            adaptersList: Array.from(this.inputAdapters.keys()),
            isShuttingDown: this.isShuttingDown,
            telegramAdminEnabled: !!this.telegramAdmin
        };

        if (this.telegramAdmin) {
            Object.assign(stats, this.telegramAdmin.getStats());
        }

        return stats;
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
                    version: "1.0.0",
                    telegram_admin_enabled: !!this.telegramAdmin
                }
            }
        );
    }

    private async handleMessage(message: IMessage): Promise<void> {
        if (this.isShuttingDown) return;

        try {
            this.logger.debug(`Новое сообщение от ${message.userId}`, {
                platform: message.platform,
                content: message.content,
                userId: message.userId
            });

            // Проверяем режим пользователя через Telegram Admin
            if (this.telegramAdmin) {
                // Создаем или получаем топик для пользователя (если еще не создан)
                await this.telegramAdmin.getOrCreateUserTopic(
                    message.userId,
                    message.platform,
                    message.metadata?.userName || message.metadata?.fullName
                );

                // Если пользователь ожидает оператора, не обрабатываем AI
                if (this.telegramAdmin.isUserWaitingForOperator(message.userId, message.platform)) {
                    this.logger.info(`Пользователь ${message.userId} (${message.platform}) ожидает оператора`);

                    // Отправляем уведомление пользователю
                    const adapter = this.inputAdapters.get(message.platform);
                    if (adapter) {
                        await adapter.sendMessage(
                            message.userId,
                            '👨‍💼 Ваше сообщение передано оператору. Пожалуйста, ожидайте ответа.'
                        );
                    }
                    return;
                }
            }

            const invokeWithTracing = this.createInvokeTracing(message);
            await invokeWithTracing(message);
        } catch (error) {
            this.logger.error("Ошибка обработки сообщения", error as Error);

            // Логируем ошибку в Telegram
            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    message.userId,
                    message.platform,
                    'error',
                    {
                        error: error.message,
                        stack: error.stack,
                        stage: 'message_handling'
                    }
                );
            }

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