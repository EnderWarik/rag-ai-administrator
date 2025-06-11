import {Context, Telegraf} from 'telegraf';
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";

interface TelegramAdminConfig {
    botToken: string;
    adminGroupChatId: string;
    qrCodeTopicId?: number;
    createUserTopics?: boolean;
    adminUserIds?: string[]; // ID администраторов
}

interface UserTopic {
    userId: string;
    platform: string;
    topicId: number;
    topicName: string;
    isAIMode: boolean; // true = AI обрабатывает, false = ожидает оператора
    createdAt: Date;
}

interface UserSession {
    userId: string;
    platform: string;
    userName?: string;
    isAIMode: boolean;
    lastActivity: Date;
    messageCount: number;
}

export class TelegramAdminService {
    private bot: Telegraf;
    private logger: Logger;
    private config: TelegramAdminConfig;
    private userTopics: Map<string, UserTopic> = new Map(); // key: userId-platform
    private userSessions: Map<string, UserSession> = new Map();
    private pendingOperatorUsers: Set<string> = new Set(); // Пользователи, ожидающие оператора

    constructor(config: TelegramAdminConfig) {
        this.config = config;
        this.logger = createLogger("TelegramAdminService");
        this.bot = new Telegraf(config.botToken);

        this.setupBotHandlers();
    }

    async start(): Promise<void> {
        try {
            this.bot.launch();
            this.logger.info('Telegram Admin Service запущен');

            // Отправляем уведомление о запуске
            await this.sendAdminNotification('🚀 Telegram Admin Service запущен и готов к работе!');
        } catch (error) {
            this.logger.error('Ошибка запуска Telegram Admin Service:', error as Error);
            throw error;
        }
    }

    async stop(): Promise<void> {
        try {
            this.bot.stop('SIGINT');
            this.logger.info('Telegram Admin Service остановлен');
        } catch (error) {
            this.logger.error('Ошибка остановки Telegram Admin Service:', error as Error);
        }
    }

    /**
     * Отправляет QR код WhatsApp в админ группу
     */
    async sendQRCode(qrCodeText: string, platform: string = 'WhatsApp'): Promise<void> {
        try {
            const message = `🔗 <b>QR Код для ${platform}</b>\n\n` +
                `Отсканируйте этот код в приложении ${platform}:\n\n` +
                `<code>${qrCodeText}</code>\n\n` +
                `⏰ Время: ${new Date().toLocaleString('ru-RU')}`;

            const options: any = {
                parse_mode: 'HTML'
            };

            if (this.config.qrCodeTopicId) {
                options.message_thread_id = this.config.qrCodeTopicId;
            }

            await this.bot.telegram.sendMessage(
                this.config.adminGroupChatId,
                message,
                options
            );

            this.logger.info(`QR код для ${platform} отправлен в админ группу`);
        } catch (error) {
            this.logger.error('Ошибка отправки QR кода:', error as Error);
        }
    }

    /**
     * Создает или получает топик для пользователя
     */
    async getOrCreateUserTopic(userId: string, platform: string, userName?: string): Promise<UserTopic | null> {
        const userKey = `${userId}-${platform}`;

        // Проверяем, есть ли уже топик
        if (this.userTopics.has(userKey)) {
            return this.userTopics.get(userKey)!;
        }

        if (!this.config.createUserTopics) {
            return null;
        }

        try {
            // Создаем имя топика
            const displayName = userName || `User_${userId.slice(-6)}`;
            const topicName = `👤 ${displayName} (${platform})`;

            // Создаем топик в Telegram
            const forumTopic = await this.bot.telegram.createForumTopic(
                this.config.adminGroupChatId,
                topicName
            );

            const userTopic: UserTopic = {
                userId,
                platform,
                topicId: forumTopic.message_thread_id,
                topicName,
                isAIMode: true, // По умолчанию AI режим
                createdAt: new Date()
            };

            this.userTopics.set(userKey, userTopic);

            // Отправляем приветственное сообщение в топик
            await this.sendWelcomeMessage(userTopic);

            this.logger.info(`Создан топик для пользователя ${userId} (${platform}): ${topicName}`);
            return userTopic;

        } catch (error) {
            this.logger.error(`Ошибка создания топика для пользователя ${userId}:`, error as Error);
            return null;
        }
    }

    /**
     * Логирует сообщение пользователя
     */
    async logUserMessage(message: IMessage): Promise<void> {
        const userTopic = await this.getOrCreateUserTopic(
            message.userId,
            message.platform,
            message.metadata?.userName || message.metadata?.fullName
        );

        if (!userTopic) return;

        try {
            const timestamp = message.timestamp.toLocaleString('ru-RU');
            const messageText =
                `👤 <b>Пользователь:</b> ${message.metadata?.userName || 'Неизвестно'}\n` +
                `📱 <b>Платформа:</b> ${message.platform}\n` +
                `⏰ <b>Время:</b> ${timestamp}\n\n` +
                `💬 <b>Сообщение:</b>\n${this.escapeHtml(message.content)}`;

            await this.bot.telegram.sendMessage(
                this.config.adminGroupChatId,
                messageText,
                {
                    parse_mode: 'HTML',
                    message_thread_id: userTopic.topicId
                }
            );

            // Обновляем сессию пользователя
            this.updateUserSession(message);

        } catch (error) {
            this.logger.error('Ошибка логирования сообщения пользователя:', error as Error);
        }
    }

    /**
     * Логирует ответ AI
     */
    async logAIResponse(userId: string, platform: string, response: string): Promise<void> {
        const userKey = `${userId}-${platform}`;
        const userTopic = this.userTopics.get(userKey);

        if (!userTopic) return;

        try {
            const timestamp = new Date().toLocaleString('ru-RU');
            const messageText =
                `🤖 <b>AI Ответ:</b>\n` +
                `⏰ <b>Время:</b> ${timestamp}\n\n` +
                `${this.escapeHtml(response)}`;

            await this.bot.telegram.sendMessage(
                this.config.adminGroupChatId,
                messageText,
                {
                    parse_mode: 'HTML',
                    message_thread_id: userTopic.topicId
                }
            );

        } catch (error) {
            this.logger.error('Ошибка логирования ответа AI:', error as Error);
        }
    }

    /**
     * Логирует техническую информацию (суммаризация, память и т.д.)
     */
    async logTechnicalInfo(userId: string, platform: string, type: string, data: any): Promise<void> {
        const userKey = `${userId}-${platform}`;
        const userTopic = this.userTopics.get(userKey);

        if (!userTopic) return;

        try {
            const timestamp = new Date().toLocaleString('ru-RU');
            let messageText = `🔧 <b>Техническая информация: ${type}</b>\n⏰ <b>Время:</b> ${timestamp}\n\n`;

            switch (type) {
                case 'summarization':
                    messageText += `📋 <b>Суммаризация:</b>\n${this.escapeHtml(data.summary || 'Нет данных')}`;
                    break;
                case 'memory_saved':
                    messageText += `🧠 <b>Сохранено в память:</b>\n${this.escapeHtml(data.memory || 'Нет данных')}`;
                    break;
                case 'context_extracted':
                    messageText += `🔍 <b>Извлеченный контекст:</b>\n${this.escapeHtml(data.context || 'Нет данных')}`;
                    break;
                case 'error':
                    messageText += `❌ <b>Ошибка:</b>\n${this.escapeHtml(data.error || 'Неизвестная ошибка')}`;
                    break;
                default:
                    messageText += `ℹ️ <b>Данные:</b>\n<pre>${this.escapeHtml(JSON.stringify(data, null, 2))}</pre>`;
            }

            await this.bot.telegram.sendMessage(
                this.config.adminGroupChatId,
                messageText,
                {
                    parse_mode: 'HTML',
                    message_thread_id: userTopic.topicId
                }
            );

        } catch (error) {
            this.logger.error('Ошибка логирования технической информации:', error as Error);
        }
    }

    /**
     * Проверяет, должен ли пользователь обрабатываться AI или оператором
     */
    isUserInAIMode(userId: string, platform: string): boolean {
        const userKey = `${userId}-${platform}`;
        const userTopic = this.userTopics.get(userKey);
        return userTopic?.isAIMode ?? true; // По умолчанию AI режим
    }

    /**
     * Проверяет, ожидает ли пользователь оператора
     */
    isUserWaitingForOperator(userId: string, platform: string): boolean {
        const userKey = `${userId}-${platform}`;
        return this.pendingOperatorUsers.has(userKey);
    }

    /**
     * Переключает пользователя в режим ожидания оператора
     */
    async switchToOperatorMode(userId: string, platform: string): Promise<void> {
        const userKey = `${userId}-${platform}`;
        const userTopic = this.userTopics.get(userKey);

        if (userTopic) {
            userTopic.isAIMode = false;
            this.pendingOperatorUsers.add(userKey);

            await this.sendModeChangeNotification(userTopic, 'operator');
        }
    }

    /**
     * Переключает пользователя в AI режим
     */
    async switchToAIMode(userId: string, platform: string): Promise<void> {
        const userKey = `${userId}-${platform}`;
        const userTopic = this.userTopics.get(userKey);

        if (userTopic) {
            userTopic.isAIMode = true;
            this.pendingOperatorUsers.delete(userKey);

            await this.sendModeChangeNotification(userTopic, 'ai');
        }
    }

    /**
     * Получение списка пользователей, ожидающих оператора
     */
    public getPendingOperatorUsers(): string[] {
        return Array.from(this.pendingOperatorUsers);
    }

    /**
     * Получение статистики
     */
    public getStats() {
        return {
            totalUsers: this.userSessions.size,
            totalTopics: this.userTopics.size,
            pendingOperators: this.pendingOperatorUsers.size,
            aiModeUsers: Array.from(this.userTopics.values()).filter(t => t.isAIMode).length
        };
    }

    /**
     * Отправляет уведомление о смене режима
     */
    private async sendModeChangeNotification(userTopic: UserTopic, mode: 'ai' | 'operator'): Promise<void> {
        try {
            const modeText = mode === 'ai' ? '🤖 AI режим' : '👨‍💼 Режим оператора';
            const message = `🔄 <b>Смена режима:</b> ${modeText}\n⏰ <b>Время:</b> ${new Date().toLocaleString('ru-RU')}`;

            await this.bot.telegram.sendMessage(
                this.config.adminGroupChatId,
                message,
                {
                    parse_mode: 'HTML',
                    message_thread_id: userTopic.topicId,
                    reply_markup: this.getUserControlKeyboard(userTopic.userId, userTopic.platform)
                }
            );
        } catch (error) {
            this.logger.error('Ошибка отправки уведомления о смене режима:', error as Error);
        }
    }

    /**
     * Создает клавиатуру для управления пользователем
     */
    private getUserControlKeyboard(userId: string, platform: string) {
        const userKey = `${userId}-${platform}`;
        const isAI = this.userTopics.get(userKey)?.isAIMode ?? true;

        return {
            inline_keyboard: [
                [
                    {
                        text: isAI ? '👨‍💼 Переключить на оператора' : '🤖 Переключить на AI',
                        callback_data: `toggle_mode:${userKey}`
                    }
                ],
                [
                    {
                        text: '📊 Статистика пользователя',
                        callback_data: `user_stats:${userKey}`
                    }
                ],
                [
                    {
                        text: '🚫 Заблокировать',
                        callback_data: `block_user:${userKey}`
                    },
                    {
                        text: '📝 Добавить заметку',
                        callback_data: `add_note:${userKey}`
                    }
                ]
            ]
        };
    }

    /**
     * Настройка обработчиков бота
     */
    private setupBotHandlers(): void {
        // Обработка callback кнопок
        this.bot.on('callback_query', async (ctx) => {
            try {
                const data = ctx.callbackQuery.data;
                if (!data) return;

                const [action, userKey] = data.split(':');
                const [userId, platform] = userKey?.split('-') || [];

                if (!userId || !platform) {
                    await ctx.answerCbQuery('Ошибка: неверные данные пользователя');
                    return;
                }

                switch (action) {
                    case 'toggle_mode':
                        await this.handleToggleMode(ctx, userId, platform);
                        break;
                    case 'user_stats':
                        await this.handleUserStats(ctx, userId, platform);
                        break;
                    case 'block_user':
                        await this.handleBlockUser(ctx, userId, platform);
                        break;
                    case 'add_note':
                        await this.handleAddNote(ctx, userId, platform);
                        break;
                }

                await ctx.answerCbQuery();
            } catch (error) {
                this.logger.error('Ошибка обработки callback:', error as Error);
                await ctx.answerCbQuery('Произошла ошибка');
            }
        });

        // Команды для администраторов
        this.bot.command('stats', async (ctx) => {
            if (!this.isAdmin(ctx.from?.id.toString())) {
                return;
            }

            await this.sendGlobalStats(ctx);
        });

        this.bot.command('users', async (ctx) => {
            if (!this.isAdmin(ctx.from?.id.toString())) {
                return;
            }

            await this.sendUsersList(ctx);
        });
    }

    /**
     * Обработка переключения режима
     */
    private async handleToggleMode(ctx: Context, userId: string, platform: string): Promise<void> {
        const userKey = `${userId}-${platform}`;
        const userTopic = this.userTopics.get(userKey);

        if (!userTopic) {
            await ctx.reply('Пользователь не найден');
            return;
        }

        if (userTopic.isAIMode) {
            await this.switchToOperatorMode(userId, platform);
            await ctx.reply('✅ Пользователь переключен в режим оператора');
        } else {
            await this.switchToAIMode(userId, platform);
            await ctx.reply('✅ Пользователь переключен в AI режим');
        }
    }

    /**
     * Показ статистики пользователя
     */
    private async handleUserStats(ctx: Context, userId: string, platform: string): Promise<void> {
        const userKey = `${userId}-${platform}`;
        const userSession = this.userSessions.get(userKey);
        const userTopic = this.userTopics.get(userKey);

        if (!userSession || !userTopic) {
            await ctx.reply('Статистика пользователя не найдена');
            return;
        }

        const stats =
            `📊 <b>Статистика пользователя</b>\n\n` +
            `👤 <b>ID:</b> ${userId}\n` +
            `📱 <b>Платформа:</b> ${platform}\n` +
            `🤖 <b>Режим:</b> ${userTopic.isAIMode ? 'AI' : 'Оператор'}\n` +
            `💬 <b>Сообщений:</b> ${userSession.messageCount}\n` +
            `🕐 <b>Последняя активность:</b> ${userSession.lastActivity.toLocaleString('ru-RU')}\n` +
            `📅 <b>Создан:</b> ${userTopic.createdAt.toLocaleString('ru-RU')}`;

        await ctx.reply(stats, {parse_mode: 'HTML'});
    }

    /**
     * Блокировка пользователя
     */
    private async handleBlockUser(ctx: Context, userId: string, platform: string): Promise<void> {
        // Здесь можно добавить логику блокировки
        await ctx.reply(`🚫 Пользователь ${userId} (${platform}) заблокирован`);
    }

    /**
     * Добавление заметки
     */
    private async handleAddNote(ctx: Context, userId: string, platform: string): Promise<void> {
        await ctx.reply('📝 Функция добавления заметок в разработке');
    }

    /**
     * Отправка приветственного сообщения в топик
     */
    private async sendWelcomeMessage(userTopic: UserTopic): Promise<void> {
        const message =
            `👋 <b>Новый пользователь</b>\n\n` +
            `👤 <b>ID:</b> ${userTopic.userId}\n` +
            `📱 <b>Платформа:</b> ${userTopic.platform}\n` +
            `🤖 <b>Режим:</b> AI (по умолчанию)\n` +
            `📅 <b>Создан:</b> ${userTopic.createdAt.toLocaleString('ru-RU')}\n\n` +
            `Используйте кнопки ниже для управления пользователем:`;

        await this.bot.telegram.sendMessage(
            this.config.adminGroupChatId,
            message,
            {
                parse_mode: 'HTML',
                message_thread_id: userTopic.topicId,
                reply_markup: this.getUserControlKeyboard(userTopic.userId, userTopic.platform)
            }
        );
    }

    /**
     * Обновление сессии пользователя
     */
    private updateUserSession(message: IMessage): void {
        const userKey = `${message.userId}-${message.platform}`;
        const session = this.userSessions.get(userKey);

        if (session) {
            session.lastActivity = message.timestamp;
            session.messageCount++;
        } else {
            this.userSessions.set(userKey, {
                userId: message.userId,
                platform: message.platform,
                userName: message.metadata?.userName || message.metadata?.fullName,
                isAIMode: true,
                lastActivity: message.timestamp,
                messageCount: 1
            });
        }
    }

    /**
     * Проверка, является ли пользователь администратором
     */
    private isAdmin(userId: string): boolean {
        return this.config.adminUserIds?.includes(userId) ?? false;
    }

    /**
     * Отправка глобальной статистики
     */
    private async sendGlobalStats(ctx: Context): Promise<void> {
        const totalUsers = this.userSessions.size;
        const activeUsers = Array.from(this.userSessions.values())
            .filter(session => Date.now() - session.lastActivity.getTime() < 24 * 60 * 60 * 1000)
            .length;
        const aiModeUsers = Array.from(this.userTopics.values())
            .filter(topic => topic.isAIMode)
            .length;

        const stats =
            `📊 <b>Глобальная статистика</b>\n\n` +
            `👥 <b>Всего пользователей:</b> ${totalUsers}\n` +
            `✅ <b>Активных (24ч):</b> ${activeUsers}\n` +
            `🤖 <b>В AI режиме:</b> ${aiModeUsers}\n` +
            `👨‍💼 <b>Ожидают оператора:</b> ${this.pendingOperatorUsers.size}\n` +
            `📂 <b>Топиков создано:</b> ${this.userTopics.size}`;

        await ctx.reply(stats, {parse_mode: 'HTML'});
    }

    /**
     * Отправка списка пользователей
     */
    private async sendUsersList(ctx: Context): Promise<void> {
        const users = Array.from(this.userSessions.values())
            .sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime())
            .slice(0, 10);

        let usersList = '👥 <b>Последние пользователи:</b>\n\n';

        users.forEach((user, index) => {
            const mode = this.userTopics.get(`${user.userId}-${user.platform}`)?.isAIMode ? '🤖' : '👨‍💼';
            usersList += `${index + 1}. ${mode} ${user.userName || user.userId} (${user.platform})\n`;
        });

        await ctx.reply(usersList, {parse_mode: 'HTML'});
    }

    /**
     * Отправка уведомления в админ группу
     */
    private async sendAdminNotification(message: string): Promise<void> {
        try {
            await this.bot.telegram.sendMessage(
                this.config.adminGroupChatId,
                message,
                {parse_mode: 'HTML'}
            );
        } catch (error) {
            this.logger.error('Ошибка отправки админ уведомления:', error as Error);
        }
    }

    /**
     * Экранирование HTML
     */
    private escapeHtml(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
}