// src/modules/memory/MemoryManager.ts
import {IMemoryExtractor} from './interfaces/IMemoryExtractor';
import {IMemoryStorage} from './interfaces/IMemoryStorage';
import {IShortTermMemory} from './interfaces/IShortTermMemory';
import {IMemoryConfig} from './interfaces/IMemoryConfig';
import {IMemoryData} from './interfaces/IMemoryData';
import {BaseMessage, HumanMessage, SystemMessage} from '@langchain/core/messages';
import {BaseChatModel} from '@langchain/core/dist/language_models/chat_models';
import {createLogger} from '@/modules/logger/composables/loggerHelpers';
import {Logger} from '@/modules/logger/Logger';

export class MemoryManager {
    private logger: Logger;
    private config: IMemoryConfig;
    private extractor: IMemoryExtractor;
    private longTermStorage: IMemoryStorage;
    private shortTermStorage: IShortTermMemory;
    private summaryModel: BaseChatModel;

    constructor(
        config: IMemoryConfig,
        extractor: IMemoryExtractor,
        longTermStorage: IMemoryStorage,
        shortTermStorage: IShortTermMemory,
        summaryModel: BaseChatModel
    ) {
        this.logger = createLogger('MemoryManager');
        this.config = config;
        this.extractor = extractor;
        this.longTermStorage = longTermStorage;
        this.shortTermStorage = shortTermStorage;
        this.summaryModel = summaryModel;
    }

    async processConversation(
        userId: string,
        platform: string,
        messages: BaseMessage[]
    ): Promise<{
        summary?: string;
        relevantMemories: IMemoryData[];
        messageCount: number;
    }> {
        const userKey = `${platform}:${userId}`;

        try {
            await this.shortTermStorage.saveConversation(userId, platform, messages);

            const allMessages = await this.shortTermStorage.getConversation(
                userId,
                platform,
                this.config.shortTerm.maxMessages
            );


            let summary: string | undefined;

            if (this.config.summary.enabled &&
                allMessages.length >= this.config.shortTerm.summaryTrigger) {
                summary = await this.generateSummary(userId, platform, allMessages);
                await this.shortTermStorage.updateSummary(userId, platform, summary);

                await this.shortTermStorage.clearOldMessages(
                    userId,
                    platform,
                    Math.floor(this.config.shortTerm.summaryTrigger / 2)
                );
            }

            // 4. Извлекаем и сохраняем долгосрочные воспоминания
            await this.extractAndStoreLongTermMemories(userId, platform, messages);

            // 5. Ищем релевантные воспоминания для текущего контекста
            const relevantMemories = await this.getRelevantMemories(userId, messages);

            return {
                summary,
                relevantMemories,
                messageCount: allMessages.length
            };

        } catch (error) {
            this.logger.error(`Ошибка обработки разговора для ${userKey}`, error as Error);
            return {
                relevantMemories: [],
                messageCount: 0
            };
        }
    }

    async getContextForPrompt(userId: string, platform: string): Promise<{
        summary?: string;
        recentMessages: any[];
        relevantMemories: IMemoryData[];
    }> {
        try {
            // Получаем summary
            const summary = this.config.summary.enabled
                ? await this.shortTermStorage.getSummary(userId, platform)
                : undefined;

            console.log("getContextForPrompt 1", summary)
            // Получаем недавние сообщения
            const recentMessages = await this.shortTermStorage.getConversation(
                userId,
                platform,
                10 // Последние 10 сообщений
            );
            console.log("getContextForPrompt 2", recentMessages)
            // Получаем релевантные долгосрочные воспоминания
            const lastUserMessage = recentMessages
                .filter(msg => msg.messageType === 'human')
                .pop();
            console.log("getContextForPrompt 3", lastUserMessage)
            const relevantMemories = lastUserMessage
                ? await this.longTermStorage.search(lastUserMessage.content, userId, 3)
                : [];
            console.log("getContextForPrompt 4", relevantMemories)
            return {
                summary: summary || undefined,
                recentMessages,
                relevantMemories
            };

        } catch (error) {
            this.logger.error('Ошибка получения контекста для промпта', error as Error);
            return {
                recentMessages: [],
                relevantMemories: []
            };
        }
    }

    async formatMemoriesForPrompt(memories: IMemoryData[]): Promise<string> {
        if (memories.length === 0) return '';

        const formattedMemories = memories.map(memory => {
            const category = memory.metadata?.category || 'general';
            const importance = memory.metadata?.importance || 5;
            const date = memory.extractedAt.toLocaleDateString('ru-RU');

            return `[${category.toUpperCase()}] ${memory.content} (важность: ${importance}/10, дата: ${date})`;
        });

        return `
# ВАЖНАЯ ИНФОРМАЦИЯ О ПОЛЬЗОВАТЕЛЕ

Ты знаешь следующие факты об этом пользователе:

${formattedMemories.join('\n')}

Используй эту информацию для персонализации общения, но не упоминай, что у тебя есть "память" или что ты "помнишь". Просто естественно используй эти знания в разговоре.
`;
    }

    // Utility методы для управления памятью
    async getAllUserMemories(userId: string): Promise<IMemoryData[]> {
        return await this.longTermStorage.getAll(userId);
    }

    async deleteUserMemory(memoryId: string): Promise<void> {
        await this.longTermStorage.delete(memoryId);
    }

    async getUserSummary(userId: string, platform: string): Promise<string | null> {
        return await this.shortTermStorage.getSummary(userId, platform);
    }

    async clearUserData(userId: string, platform: string): Promise<void> {
        // Очищаем краткосрочную память
        await this.shortTermStorage.clearOldMessages(userId, platform, 0);

        // Очищаем долгосрочную память
        const memories = await this.longTermStorage.getAll(userId);
        for (const memory of memories) {
            if (memory.id) {
                await this.longTermStorage.delete(memory.id);
            }
        }

        this.logger.info(`Очищены все данные пользователя ${userId}:${platform}`);
    }

    private async generateSummary(
        userId: string,
        platform: string,
        messages: any[]
    ): Promise<string> {
        try {
            const conversationText = messages
                .map(msg => `${msg.message_type === 'human' ? 'Пользователь' : 'Ассистент'}: ${msg.content}`)
                .join('\n');

            const systemPrompt = `Ты создаешь краткие сводки разговоров для сохранения контекста.

Твоя задача - создать краткую сводку (не более ${this.config.summary.maxLength} слов) предыдущего разговора с пользователем.

ВКЛЮЧИ В СВОДКУ:
- Основные темы обсуждения
- Принятые решения или договоренности  
- Важные предпочтения пользователя
- Нерешенные вопросы

НЕ ВКЛЮЧАЙ:
- Мелкие детали
- Повторяющуюся информацию
- Техническую информацию о системе

Формат: краткий текст от 3-го лица, описывающий что обсуждалось.`;

            const response = await this.summaryModel.invoke([
                new SystemMessage(systemPrompt),
                new HumanMessage(`Разговор для суммаризации:\n\n${conversationText}`)
            ]);

            const summary = response.content as string;
            this.logger.debug(`Создан summary для ${userId}: ${summary.substring(0, 100)}...`);

            return summary;

        } catch (error) {
            this.logger.error('Ошибка создания summary', error as Error);
            return 'Краткая сводка недоступна';
        }
    }

    private async extractAndStoreLongTermMemories(
        userId: string,
        platform: string,
        messages: BaseMessage[]
    ): Promise<void> {
        if (!this.config.longTerm.enabled) return;

        try {
            // Извлекаем только человеческие сообщения для анализа
            const humanMessages = messages
                .filter(msg => msg instanceof HumanMessage)
                .map(msg => msg.content as string);

            if (humanMessages.length === 0) return;

            // Извлекаем воспоминания
            const memories = await this.extractor.extractMemories(
                humanMessages,
                userId,
                platform
            );

            console.log("извлеченные воспоминания ", memories)
            // Сохраняем в долгосрочную память
            for (const memory of memories) {
                await this.longTermStorage.store(memory);
            }

            if (memories.length > 0) {
                this.logger.info(`Сохранено ${memories.length} новых воспоминаний для ${userId}`);
            }

        } catch (error) {
            this.logger.error('Ошибка извлечения долгосрочных воспоминаний', error as Error);
        }
    }

    private async getRelevantMemories(
        userId: string,
        messages: BaseMessage[]
    ): Promise<IMemoryData[]> {
        if (!this.config.longTerm.enabled) return [];

        try {
            // Используем последнее сообщение пользователя для поиска
            const lastHumanMessage = messages
                .filter(msg => msg instanceof HumanMessage)
                .pop();

            if (!lastHumanMessage) return [];

            const query = lastHumanMessage.content as string;
            //todo: сделать проперти platform in search
            return await this.longTermStorage.search(query, userId, 3);

        } catch (error) {
            this.logger.error('Ошибка поиска релевантных воспоминаний', error as Error);
            return [];
        }
    }
}