"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConversationService = void 0;
const Conversation_1 = require("../../../../modules/db/entities/Conversation");
const AppDataSource_1 = require("../../../../modules/db/AppDataSource");
const messages_1 = require("@langchain/core/messages");
const LoggerFactory_1 = require("../../../../modules/logger/LoggerFactory");
class ConversationService {
    constructor() {
        this.repository = AppDataSource_1.AppDataSource.getRepository(Conversation_1.Conversation);
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    saveMessages(userId, messages) {
        return __awaiter(this, void 0, void 0, function* () {
            if (messages.length === 0)
                return;
            const conversations = messages.map(msg => ({
                userId,
                messageType: (0, messages_1.isAIMessage)(msg) ? 'ai' : 'human',
                content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
                metadata: {
                    id: msg.id,
                    additional_kwargs: msg.additional_kwargs || {},
                    response_metadata: msg.response_metadata || {},
                },
            }));
            yield this.repository.save(conversations);
            this.logger.debug(`Сохранено ${messages.length} сообщений для ${userId}`);
            yield this.getMessages(userId);
        });
    }
    getMessages(userId_1) {
        return __awaiter(this, arguments, void 0, function* (userId, limit = 50) {
            const messages = yield this.repository.find({
                where: { userId },
                order: { timestamp: 'DESC' },
                take: limit,
                select: ['messageType', 'content', 'timestamp', 'metadata']
            });
            return messages.reverse();
        });
    }
    getMessageCount(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            return yield this.repository.countBy({ userId });
        });
    }
    clearOldMessages(userId, keepLast) {
        return __awaiter(this, void 0, void 0, function* () {
            const allMessages = yield this.repository.find({
                where: { userId },
                order: { timestamp: 'DESC' },
                select: ['id']
            });
            if (allMessages.length <= keepLast)
                return 0;
            const keepIds = allMessages.slice(0, keepLast).map(msg => msg.id);
            const result = yield this.repository
                .createQueryBuilder()
                .delete()
                .where('userId = :userId', { userId })
                .andWhere('id NOT IN (:...keepIds)', { keepIds })
                .execute();
            const deletedCount = result.affected || 0;
            this.logger.debug(`Очищены старые сообщения для ${userId}, удалено ${deletedCount} записей`);
            return deletedCount;
        });
    }
}
exports.ConversationService = ConversationService;
