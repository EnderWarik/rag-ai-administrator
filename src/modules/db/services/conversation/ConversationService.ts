import {IConversationService} from "@/modules/db/services/conversation/interfaces/IConversationService";
import {Repository} from "typeorm";
import {Conversation} from "@/modules/db/entities/Conversation";
import {Logger} from "@/modules/logger/Logger";
import {AppDataSource} from "@/modules/db/AppDataSource";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {BaseMessage, isAIMessage} from "@langchain/core/messages";

export class ConversationService implements IConversationService {
    private repository: Repository<Conversation>;
    private logger: Logger;

    constructor() {
        this.repository = AppDataSource.getRepository(Conversation);
        this.logger = createLogger('ConversationRepository');
    }

    async saveMessages(userId: string, platform: string, messages: BaseMessage[]): Promise<void> {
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

        await this.repository.save(conversations);
        this.logger.debug(`Сохранено ${messages.length} сообщений для ${userId}:${platform}`);
    }

    async getMessages(userId: string, platform: string, limit = 50): Promise<Conversation[]> {
        const messages = await this.repository.find({
            where: {userId, platform},
            order: {timestamp: 'DESC'},
            take: limit,
            select: ['messageType', 'content', 'timestamp', 'metadata']
        });

        return messages.reverse();
    }

    async getMessageCount(userId: string, platform: string): Promise<number> {
        return await this.repository.countBy({userId, platform});
    }

    async clearOldMessages(userId: string, platform: string, keepLast: number): Promise<number> {
        const allMessages = await this.repository.find({
            where: {userId, platform},
            order: {timestamp: 'DESC'},
            select: ['id']
        });

        if (allMessages.length <= keepLast) return 0;

        const keepIds = allMessages.slice(0, keepLast).map(msg => msg.id);

        const result = await this.repository
            .createQueryBuilder()
            .delete()
            .where('userId = :userId', {userId})
            .andWhere('platform = :platform', {platform})
            .andWhere('id NOT IN (:...keepIds)', {keepIds})
            .execute();

        const deletedCount = result.affected || 0;
        this.logger.debug(`Очищены старые сообщения для ${userId}:${platform}, удалено ${deletedCount} записей`);

        return deletedCount;
    }

}