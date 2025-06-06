import {Repository} from 'typeorm';
import {Conversation} from '../entities/Conversation';
import {Summary} from '../entities/Summary';
import {Logger} from '@/modules/logger/Logger';
import {createLogger} from '@/modules/logger/composables/loggerHelpers';
import {AppDataSource} from "@/modules/db/AppDataSource";
import {BaseMessage, isAIMessage} from "@langchain/core/messages";

export interface UserStats {
    totalMessages: number;
    firstMessageDate: Date | null;
    lastMessageDate: Date | null;
    hasSummary: boolean;
}

export class ConversationRepository {
    private convRepo: Repository<Conversation>;
    private sumRepo: Repository<Summary>;
    private logger: Logger;

    constructor() {
        this.convRepo = AppDataSource.getRepository(Conversation);
        this.sumRepo = AppDataSource.getRepository(Summary);
        this.logger = createLogger('ConversationRepository');
    }

    /** Сохраняет массив сообщений */
    async saveConversation(userId: string, platform: string, messages: BaseMessage[]): Promise<void> {
        if (messages.length === 0) return;

        const conversations = messages.map(msg => ({
            userId,
            platform,
            messageType: isAIMessage(msg) ? 'ai' as const : 'human' as const,
            content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
            metadata: {
                id: msg.id,
                additional_kwargs: msg.additional_kwargs || {},
                response_metadata: msg.response_metadata || {},
            },
        }));

        await this.convRepo.save(conversations);
        this.logger.debug(`Сохранено ${messages.length} сообщений для ${userId}:${platform}`);
    }

    /** Возвращает последние N сообщений в хронологическом порядке */
    async getConversation(userId: string, platform: string, limit = 50) {
        const messages = await this.convRepo.find({
            where: {userId, platform},
            order: {timestamp: 'DESC'},
            take: limit,
            select: ['messageType', 'content', 'timestamp', 'metadata']
        });

        return messages.reverse(); // Возвращаем в хронологическом порядке
    }

    /** Возвращает summary или null */
    async getSummary(userId: string, platform: string): Promise<string | null> {
        const summary = await this.sumRepo.findOneBy({userId, platform});
        return summary?.summary || null;
    }

    /** Обновляет или создаёт summary */
    async updateSummary(userId: string, platform: string, summary: string): Promise<void> {
        const messageCount = await this.convRepo.countBy({userId, platform});

        await this.sumRepo.upsert({
            userId,
            platform,
            summary,
            messageCount
        }, ['userId', 'platform']); // upsert по уникальному ключу

        this.logger.debug(`Summary обновлён для ${userId}:${platform}`);
    }

    /** Очищает старые сообщения, оставляя последние keepLast */
    async clearOldMessages(userId: string, platform: string, keepLast: number): Promise<void> {
        // Получаем все записи, отсортированные по времени (новые первые)
        const allMessages = await this.convRepo.find({
            where: {userId, platform},
            order: {timestamp: 'DESC'},
            select: ['id']
        });

        // Если записей меньше или равно keepLast, ничего не удаляем
        if (allMessages.length <= keepLast) return;

        // Получаем ID записей, которые нужно оставить (первые keepLast)
        const keepIds = allMessages.slice(0, keepLast).map(msg => msg.id);

        // Удаляем все записи, кроме тех, что в keepIds
        const result = await this.convRepo
            .createQueryBuilder()
            .delete()
            .where('userId = :userId', {userId})
            .andWhere('platform = :platform', {platform})
            .andWhere('id NOT IN (:...keepIds)', {keepIds})
            .execute();

        this.logger.debug(`Очищены старые сообщения для ${userId}:${platform}, удалено ${result.affected || 0} записей`);
    }

    /** Возвращает статистику пользователя */
    async getUserStats(userId: string, platform: string): Promise<UserStats> {
        const [totalMessages, oldestMessage, newestMessage, hasSummary] = await Promise.all([
            this.convRepo.countBy({userId, platform}),
            this.convRepo.findOne({
                where: {userId, platform},
                order: {timestamp: 'ASC'},
                select: ['timestamp']
            }),
            this.convRepo.findOne({
                where: {userId, platform},
                order: {timestamp: 'DESC'},
                select: ['timestamp']
            }),
            this.sumRepo.existsBy({userId, platform})
        ]);

        return {
            totalMessages,
            firstMessageDate: oldestMessage?.timestamp || null,
            lastMessageDate: newestMessage?.timestamp || null,
            hasSummary
        };
    }

    /** Полнотекстовый поиск (упрощенный через LIKE) */
    async searchMessages(userId: string, platform: string, searchQuery: string, limit = 10) {
        const messages = await this.convRepo
            .createQueryBuilder('c')
            .where('c.userId = :userId', {userId})
            .andWhere('c.platform = :platform', {platform})
            .andWhere('c.content ILIKE :search', {search: `%${searchQuery}%`})
            .orderBy('c.timestamp', 'DESC')
            .take(limit)
            .getMany();

        return messages.map(msg => ({
            messageType: msg.messageType,
            content: msg.content,
            timestamp: msg.timestamp,
            metadata: msg.metadata,
            rank: 1 // Простая заглушка вместо ts_rank
        }));
    }

    /** Удаляет все данные пользователя */
    async deleteAllUserData(userId: string, platform?: string): Promise<void> {
        const where = platform ? {userId, platform} : {userId};

        await Promise.all([
            this.convRepo.delete(where),
            this.sumRepo.delete(where)
        ]);

        this.logger.info(`Удалены все данные ${userId}${platform ? `:${platform}` : ''}`);
    }
}