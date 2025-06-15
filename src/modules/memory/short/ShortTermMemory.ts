import {IShortTermMemory} from './interfaces/IShortTermMemory';
import {Logger} from '@/modules/logger/Logger';

import {
    ConversationGetParams,
    ConversationSaveParams,
    IShortMemoryBaseParams,
    MessagesCleanupParams,
    SummaryUpdateParams
} from "@/modules/memory/short/interfaces/IShortMemoryBaseParams";
import {IConversationService} from "@/modules/db/services/conversation/interfaces/IConversationService";
import {ISummaryService} from "@/modules/db/services/summary/repositories/ISummaryService";
import {Conversation} from "@/modules/db/entities/Conversation";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class ShortTermMemory implements IShortTermMemory {
    private logger: Logger;

    private conversationService: IConversationService;
    private summaryRepo: ISummaryService;

    constructor(
        conversationRepo: IConversationService,
        summaryRepo: ISummaryService
    ) {
        this.logger = LoggerFactory.createWithAdminNotifier('ShortTermMemory');
        this.conversationService = conversationRepo;
        this.summaryRepo = summaryRepo;
    }

    async saveConversation(params: ConversationSaveParams): Promise<void> {
        try {
            await this.conversationService.saveMessages(params.userId, params.messages);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.saveConversation', error as Error);
            throw error;
        }
    }

    async getConversation(params: ConversationGetParams): Promise<Conversation[]> {
        try {
            return await this.conversationService.getMessages(
                params.userId,
                params.limit
            );
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.getConversation', error as Error);
            return [];
        }
    }

    async getSummary(params: IShortMemoryBaseParams): Promise<string | null> {
        try {
            return await this.summaryRepo.getSummary(params.userId);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.getSummary', error as Error);
            return null;
        }
    }

    /**
     * Обновить резюме (простое)
     */
    async updateSummary(params: SummaryUpdateParams): Promise<void> {
        try {
            const messageCount = await this.conversationService.getMessageCount(params.userId);
            await this.summaryRepo.updateSummary(params.userId, params.summary, messageCount);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.updateSummary', error as Error);
            throw error;
        }
    }

    async clearOldMessages(params: MessagesCleanupParams): Promise<void> {
        try {
            await this.conversationService.clearOldMessages(params.userId, params.keepLast);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.clearOldMessages', error as Error);
            throw error;
        }
    }
}