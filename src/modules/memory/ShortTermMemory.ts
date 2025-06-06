import {IShortTermMemory} from './interfaces/IShortTermMemory';
import {Logger} from '@/modules/logger/Logger';
import {createLogger} from '@/modules/logger/composables/loggerHelpers';
import {ConversationRepository} from "@/modules/db/repositories/ConversationRepository";
import {BaseMessage} from "@langchain/core/messages";

export class ShortTermMemory implements IShortTermMemory {
    private logger: Logger;
    //todo: бахнуть инверсию зависимостей
    private repo: ConversationRepository;

    constructor(repo: ConversationRepository) {
        this.logger = createLogger('ShortTermMemory');
        this.repo = repo;
    }

    async saveConversation(
        userId: string,
        platform: string,
        messages: BaseMessage[]
    ): Promise<void> {
        try {
            await this.repo.saveConversation(userId, platform, messages);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.saveConversation', error as Error);
            throw error;
        }
    }

    async getConversation(
        userId: string,
        platform: string,
        limit = 50
    ): Promise<Array<{
        messageType: 'human' | 'ai';
        content: string;
        timestamp: Date;
        metadata: any;
    }>> {
        try {
            return await this.repo.getConversation(userId, platform, limit);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.getConversation', error as Error);
            return [];
        }
    }

    async getSummary(userId: string, platform: string): Promise<string | null> {
        try {
            return await this.repo.getSummary(userId, platform);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.getSummary', error as Error);
            return null;
        }
    }

    async updateSummary(
        userId: string,
        platform: string,
        summary: string
    ): Promise<void> {
        try {
            await this.repo.updateSummary(userId, platform, summary);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.updateSummary', error as Error);
            throw error;
        }
    }

    async clearOldMessages(
        userId: string,
        platform: string,
        keepLast: number
    ): Promise<void> {
        try {
            await this.repo.clearOldMessages(userId, platform, keepLast);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.clearOldMessages', error as Error);
            throw error;
        }
    }

    async getUserStats(
        userId: string,
        platform: string
    ): Promise<{
        totalMessages: number;
        firstMessageDate: Date | null;
        lastMessageDate: Date | null;
        hasSummary: boolean;
    }> {
        try {
            return await this.repo.getUserStats(userId, platform);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.getUserStats', error as Error);
            return {
                totalMessages: 0,
                firstMessageDate: null,
                lastMessageDate: null,
                hasSummary: false,
            };
        }
    }

    async searchMessages(
        userId: string,
        platform: string,
        searchQuery: string,
        limit = 10
    ): Promise<Array<{
        messageType: 'human' | 'ai';
        content: string;
        timestamp: Date;
        metadata: any;
        rank: number;
    }>> {
        try {
            return await this.repo.searchMessages(userId, platform, searchQuery, limit);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.searchMessages', error as Error);
            return [];
        }
    }

    async deleteAllUserData(
        userId: string,
        platform?: string
    ): Promise<void> {
        try {
            await this.repo.deleteAllUserData(userId, platform);
        } catch (error) {
            this.logger.error('Ошибка в ShortTermMemory.deleteAllUserData', error as Error);
            throw error;
        }
    }
}