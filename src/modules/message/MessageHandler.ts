import {Logger} from "@/modules/logger/Logger";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {UserService} from "@/modules/db/services/user/UserService";
import {MemoryManager} from "@/modules/memory/MemoryManager";
import {HumanMessage} from "@langchain/core/messages";

/**
 * MessageHandler - прослойка между Consumer и AIProcessor
 * Отвечает за:
 * - Работу с пользователями (создание, обновление)
 * - Уведомления админа о начале и завершении обработки
 * - Логирование сообщений
 * - Обработку режима оператора
 * - Сохранение сообщений в память
 */
export class MessageHandler {
    private aiProcessor: AIProcessor;
    private adminService: IAdminService;
    private userService: UserService;
    private memoryManager: MemoryManager;
    private logger: Logger;

    constructor(
        aiProcessor: AIProcessor,
        adminService: IAdminService,
        userService: UserService,
        memoryManager: MemoryManager
    ) {
        this.aiProcessor = aiProcessor;
        this.adminService = adminService;
        this.userService = userService;
        this.memoryManager = memoryManager;
        this.logger = LoggerFactory.create(this.constructor.name);
    }

    /**
     * Основной метод обработки сообщения
     */
    async handleMessage(message: IMessage): Promise<string | void> {
        const startTime = Date.now();

        try {
            this.logger.debug("Начало обработки сообщения", {
                userId: message.userId,
                platform: message.platform,
                messageLength: message.content.length
            });

            // 1. Получаем или создаем пользователя
            const user = await this.getOrCreateUser(message);

            // 2. Уведомляем админа о начале обработки
            await this.notifyAdminMessageReceived(user, message);

            // 3. Проверяем режим оператора
            if (await this.handleOperatorMode(user, message)) {
                return; // Сообщение обработано оператором
            }

            // 4. Обрабатываем через AI
            const aiResponse = await this.processWithAI(message, user.id);

            // 5. Уведомляем админа об успешной обработке
            await this.notifyAdminMessageProcessed(user, message, aiResponse, startTime);

            return aiResponse;

        } catch (error) {
            const processingTime = Date.now() - startTime;

            // Уведомляем админа об ошибке
            await this.notifyAdminError(message, error as Error, processingTime);

            this.logger.error("Ошибка обработки сообщения", error as Error, {
                userId: message.userId,
                platform: message.platform,
                processingTime
            });

            throw error;
        }
    }

    /**
     * Получает статус готовности компонентов
     */
    getStatus(): {
        aiProcessor: boolean;
        adminService: boolean;
        userService: boolean;
        memoryManager: boolean;
    } {
        return {
            aiProcessor: this.aiProcessor.getStatus().isReady,
            adminService: !!this.adminService,
            userService: !!this.userService,
            memoryManager: !!this.memoryManager
        };
    }

    /**
     * Методы для ручного управления (если потребуется)
     */
    async forceProcessMessage(message: IMessage): Promise<string> {
        // Принудительная обработка сообщения без проверок оператора
        const user = await this.getOrCreateUser(message);
        return await this.processWithAI(message, user.id);
    }

    async getAIStatus(): Promise<boolean> {
        return await this.aiProcessor.isReady();
    }

    /**
     * Получает существующего пользователя или создает нового
     */
    private async getOrCreateUser(message: IMessage) {
        const dto = this.userService.createUserDtoFromMessage(message);
        let user = await this.userService.findUser(dto);

        if (!user || !user.telegramTopicId) {
            if (!user) {
                user = await this.userService.createUser(dto);
                this.logger.info("Создан новый пользователь", {
                    userId: user.id,
                    platform: message.platform
                });
            }

            const topicId = await this.adminService.createUserTopic(user);
            user = await this.userService.updateUser(user.id, {
                telegramTopicId: topicId,
            });

            await this.adminService.sendWelcomeMessage(user);

            this.logger.info("Настроен топик для пользователя", {
                userId: user.id,
                topicId
            });
        }

        return user;
    }

    /**
     * Обрабатывает режим оператора
     */
    private async handleOperatorMode(user: any, message: IMessage): Promise<boolean> {
        if (user.isOperatorHandle && user.telegramTopicId) {
            this.logger.info("Сообщение обрабатывается в режиме оператора", {
                userId: user.id,
                platform: message.platform
            });

            // Сохраняем сообщение в память
            await this.memoryManager.saveMessage(
                user.id,
                user.platform,
                new HumanMessage(message.content)
            );

            // Пересылаем сообщение в топик оператора
            await this.adminService.sendMessageToTopic(
                user.telegramTopicId,
                message.content,
                "ошибка отправки сообщения клиента при работе оператора"
            );

            return true; // Сообщение обработано оператором
        }

        return false; // Продолжаем обработку через AI
    }

    /**
     * Обрабатывает сообщение через AI
     */
    private async processWithAI(message: IMessage, userId: string): Promise<string> {
        // Создаем traceable wrapper для мониторинга
        const traceableProcessor = this.aiProcessor.createTraceableProcessor(message);

        // Обрабатываем через AI
        const response = await traceableProcessor(message, userId);

        this.logger.debug("AI обработка завершена", {
            userId,
            responseLength: response.length
        });

        return response;
    }

    /**
     * Уведомляет админа о получении сообщения
     */
    private async notifyAdminMessageReceived(user: any, message: IMessage): Promise<void> {
        try {
            await this.adminService.logUserMessage(user, message);

            this.logger.debug("Админ уведомлен о получении сообщения", {
                userId: user.id,
                messageId: message.id
            });
        } catch (error) {
            this.logger.warn("Ошибка уведомления админа о получении сообщения", error as Error);
            // Не прерываем обработку из-за ошибки уведомления
        }
    }

    /**
     * Уведомляет админа об успешной обработке
     */
    private async notifyAdminMessageProcessed(
        user: any,
        message: IMessage,
        response: string,
        startTime: number
    ): Promise<void> {
        try {
            const processingTime = Date.now() - startTime;

            await this.adminService.logAIResponse(user, response);

            // Дополнительно логируем статистику обработки
            await this.adminService.logTechnicalInfo?.(
                user.id,
                message.platform,
                'message_processed',
                {
                    messageId: message.id,
                    processingTime,
                    responseLength: response.length,
                    timestamp: new Date().toISOString()
                }
            );

            this.logger.debug("Админ уведомлен об успешной обработке", {
                userId: user.id,
                messageId: message.id,
                processingTime
            });
        } catch (error) {
            this.logger.warn("Ошибка уведомления админа об обработке", error as Error);
            // Не прерываем обработку из-за ошибки уведомления
        }
    }

    /**
     * Уведомляет админа об ошибке обработки
     */
    private async notifyAdminError(message: IMessage, error: Error, processingTime: number): Promise<void> {
        try {
            // Пытаемся получить пользователя для логирования ошибки
            const dto = this.userService.createUserDtoFromMessage(message);
            const user = await this.userService.findUser(dto);

            if (user) {
                await this.adminService.logTechnicalInfo?.(
                    user.id,
                    message.platform,
                    'processing_error',
                    {
                        messageId: message.id,
                        error: error.message,
                        stack: error.stack,
                        processingTime,
                        timestamp: new Date().toISOString()
                    }
                );
            }

            this.logger.debug("Админ уведомлен об ошибке", {
                userId: message.userId,
                messageId: message.id,
                error: error.message
            });
        } catch (adminError) {
            this.logger.warn("Ошибка уведомления админа об ошибке", adminError as Error);
        }
    }
}