import {IMemoryExtractor} from './interfaces/IMemoryExtractor';
import {IMemoryStorage} from './interfaces/IMemoryStorage';
import {IMemoryConfig} from './interfaces/IMemoryConfig';
import {IMemoryData} from './interfaces/IMemoryData';
import {BaseMessage, HumanMessage, SystemMessage} from '@langchain/core/messages';
import {BaseChatModel} from '@langchain/core/dist/language_models/chat_models';
import {Logger} from '@/modules/logger/Logger';
import {IShortTermMemory} from "@/modules/memory/short/interfaces/IShortTermMemory";
import {Conversation} from "@/modules/db/entities/Conversation";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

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
        this.logger = LoggerFactory.createWithAdminNotifier('MemoryManager');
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
        messageCount: number;
    }> {
        const userKey = `${platform}:${userId}`;


        try {
            const allMessages = await this.shortTermStorage.getConversation({
                    userId,
                    platform,
                    limit: this.config.shortTerm.maxMessages
                }
            );

            const recentMessages = this.config.longTerm.extractionTrigger;

            if (messages.length >= recentMessages) {
                await this.extractAndStoreLongTermMemories(userId, platform, messages);

            }

            let summary: string | undefined;

            if (this.config.summary.enabled &&
                allMessages.length >= this.config.shortTerm.summaryTrigger) {
                const halfTrigger = Math.floor(this.config.shortTerm.summaryTrigger / 2)
                const slicedMessages = allMessages.slice(0, halfTrigger)
                summary = await this.generateSummary(userId, platform, slicedMessages);
                await this.shortTermStorage.updateSummary({userId, platform, summary});

                await this.shortTermStorage.clearOldMessages({
                    userId,
                    platform,
                    keepLast: Math.floor(this.config.shortTerm.summaryTrigger / 2)
                });
            }


            return {
                summary,
                messageCount: allMessages.length
            };

        } catch (error) {
            this.logger.error(`Ошибка обработки разговора для ${userKey}`, error as Error);
            return {
                messageCount: 0
            };
        }
    }

    async saveMessage(userId: string, platform: string, message: BaseMessage): Promise<void> {
        try {
            await this.shortTermStorage.saveConversation({userId, platform, messages: [message]});
        } catch (error) {
            this.logger.error('Ошибка сохранения сообщения', error as Error);
        }
    }

    async getContextForPrompt(userId: string, platform: string): Promise<{
        summary?: string;
        recentMessages: Conversation[];
        relevantMemories: IMemoryData[];
    }> {
        try {
            const summary = this.config.summary.enabled
                ? await this.shortTermStorage.getSummary({userId, platform})
                : undefined;


            const recentMessages = await this.shortTermStorage.getConversation({
                    userId,
                    platform,
                }
            );


            const lastUserMessage = recentMessages
                .filter(msg => msg.messageType === 'human')
                .pop();

            const relevantMemories = lastUserMessage
                ? await this.longTermStorage.search(lastUserMessage.content, userId, platform, 3)
                : [];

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

    private async generateSummary(
        userId: string,
        platform: string,
        messages: Conversation[]
    ): Promise<string> {
        try {

            let preparedMessageToSummary = ''

            const beforeSummary = await this.shortTermStorage.getSummary({userId, platform})

            if (beforeSummary) {
                preparedMessageToSummary += beforeSummary + "\n"
            }
            const conversationText = messages
                .map(msg => `${msg.messageType === 'human' ? 'Пользователь' : 'Ассистент'}: ${msg.content}`)
                .join('\n');

            preparedMessageToSummary += conversationText
            const systemPrompt = this.config.summary.systemPrompt

            const response = await this.summaryModel.invoke([
                new SystemMessage(systemPrompt),
                new HumanMessage(`Разговор для суммаризации:\n\n${preparedMessageToSummary}`)
            ]);

            const summary = response.content as string;
            this.logger.debug(`Создан summary для ${userId}: ${summary}`);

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
            const humanMessages = messages
                .filter(msg => msg instanceof HumanMessage)
                .map(msg => msg.content as string);

            if (humanMessages.length === 0) return;

            const memories = await this.extractor.extractMemories(
                humanMessages,
                userId,
                platform
            );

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
        messages: BaseMessage[],
        platform: string,
    ): Promise<IMemoryData[]> {
        if (!this.config.longTerm.enabled) return [];

        try {
            const lastHumanMessage = messages
                .filter(msg => msg instanceof HumanMessage)
                .pop();

            if (!lastHumanMessage) return [];

            const query = lastHumanMessage.content as string;
            return await this.longTermStorage.search(query, userId, platform, 3);

        } catch (error) {
            this.logger.error('Ошибка поиска релевантных воспоминаний', error as Error);
            return [];
        }
    }
}