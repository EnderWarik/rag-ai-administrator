import {IConversationService} from "@/modules/db/services/conversation/interfaces/IConversationService";
import {Repository} from "typeorm";
import {Conversation} from "@/modules/db/entities/Conversation";
import {Logger} from "@/modules/logger/Logger";
import {AppDataSource} from "@/modules/db/AppDataSource";
import {BaseMessage, isAIMessage} from "@langchain/core/messages";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class ConversationService implements IConversationService {
    private repository: Repository<Conversation>;
    private logger: Logger;

    constructor() {
        this.repository = AppDataSource.getRepository(Conversation);
        this.logger = LoggerFactory.createWithAdminNotifier('ConversationRepository');
    }

    async saveMessages(userId: string, messages: BaseMessage[]): Promise<void> {
        if (messages.length === 0) return;

        const conversations = messages.map(msg => ({
            userId,
            messageType: isAIMessage(msg) ? 'ai' as const : 'human' as const,
            content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
            metadata: {
                id: msg.id,
                additional_kwargs: msg.additional_kwargs || {},
                response_metadata: msg.response_metadata || {},
            },
        }));


        await this.repository.save(conversations);
        this.logger.debug(`Сохранено ${messages.length} сообщений для ${userId}`);

        await this.getMessages(userId)
    }

    async getMessages(userId: string, limit = 50): Promise<Conversation[]> {
        const messages = await this.repository.find({
            where: {userId},
            order: {timestamp: 'DESC'},
            take: limit,
            select: ['messageType', 'content', 'timestamp', 'metadata']
        });

        return messages.reverse();
    }

    async getMessageCount(userId: string): Promise<number> {
        return await this.repository.countBy({userId});
    }

    async clearOldMessages(userId: string, keepLast: number): Promise<number> {
        const allMessages = await this.repository.find({
            where: {userId},
            order: {timestamp: 'DESC'},
            select: ['id']
        });

        if (allMessages.length <= keepLast) return 0;

        const keepIds = allMessages.slice(0, keepLast).map(msg => msg.id);

        const result = await this.repository
            .createQueryBuilder()
            .delete()
            .where('userId = :userId', {userId})
            .andWhere('id NOT IN (:...keepIds)', {keepIds})
            .execute();

        const deletedCount = result.affected || 0;
        this.logger.debug(`Очищены старые сообщения для ${userId}, удалено ${deletedCount} записей`);

        return deletedCount;
    }

}