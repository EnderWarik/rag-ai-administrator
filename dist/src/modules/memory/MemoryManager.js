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
exports.MemoryManager = void 0;
const messages_1 = require("@langchain/core/messages");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class MemoryManager {
    constructor(config, extractor, longTermStorage, shortTermStorage, summaryModel) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.config = config;
        this.extractor = extractor;
        this.longTermStorage = longTermStorage;
        this.shortTermStorage = shortTermStorage;
        this.summaryModel = summaryModel;
    }
    processConversation(userId, platform, messages) {
        return __awaiter(this, void 0, void 0, function* () {
            const userKey = `${platform}:${userId}`;
            try {
                const allMessages = yield this.shortTermStorage.getConversation({
                    userId,
                    platform,
                    limit: this.config.shortTerm.maxMessages
                });
                // const recentMessages = this.config.longTerm.extractionTrigger;
                // if (messages.length >= recentMessages) {
                //     await this.extractAndStoreLongTermMemories(userId, platform, messages);
                //
                // }
                let summary;
                if (this.config.summary.enabled &&
                    allMessages.length >= this.config.shortTerm.summaryTrigger) {
                    const halfTrigger = Math.floor(this.config.shortTerm.summaryTrigger / 2);
                    const slicedMessages = allMessages.slice(0, halfTrigger);
                    summary = yield this.generateSummary(userId, platform, slicedMessages);
                    yield this.shortTermStorage.updateSummary({ userId, platform, summary });
                    yield this.shortTermStorage.clearOldMessages({
                        userId,
                        platform,
                        keepLast: halfTrigger
                    });
                }
                return {
                    summary,
                    messageCount: allMessages.length
                };
            }
            catch (error) {
                this.logger.error(`Ошибка обработки разговора для ${userKey}`, error);
                return {
                    messageCount: 0
                };
            }
        });
    }
    saveMessage(userId, platform, message) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.shortTermStorage.saveConversation({ userId, platform, messages: [message] });
            }
            catch (error) {
                this.logger.error('Ошибка сохранения сообщения', error);
            }
        });
    }
    getContextForPrompt(userId, platform) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const summary = this.config.summary.enabled
                    ? yield this.shortTermStorage.getSummary({ userId, platform })
                    : undefined;
                const recentMessages = yield this.shortTermStorage.getConversation({
                    userId,
                    platform,
                });
                const lastUserMessage = recentMessages
                    .filter(msg => msg.messageType === 'human')
                    .pop();
                // const relevantMemories = lastUserMessage
                //     ? await this.longTermStorage.search(lastUserMessage.content, userId, platform, 3)
                //     : [];
                return {
                    summary: summary || undefined,
                    recentMessages,
                };
            }
            catch (error) {
                this.logger.error('Ошибка получения контекста для промпта', error);
                return {
                    recentMessages: [],
                };
            }
        });
    }
    formatMemoriesForPrompt(memories) {
        return __awaiter(this, void 0, void 0, function* () {
            if (memories.length === 0)
                return '';
            const formattedMemories = memories.map(memory => {
                var _a, _b;
                const category = ((_a = memory.metadata) === null || _a === void 0 ? void 0 : _a.category) || 'general';
                const importance = ((_b = memory.metadata) === null || _b === void 0 ? void 0 : _b.importance) || 5;
                const date = memory.extractedAt.toLocaleDateString('ru-RU');
                return `[${category.toUpperCase()}] ${memory.content} (важность: ${importance}/10, дата: ${date})`;
            });
            return `
# ВАЖНАЯ ИНФОРМАЦИЯ О ПОЛЬЗОВАТЕЛЕ

Ты знаешь следующие факты об этом пользователе:

${formattedMemories.join('\n')}

Используй эту информацию для персонализации общения, но не упоминай, что у тебя есть "память" или что ты "помнишь". Просто естественно используй эти знания в разговоре.
`;
        });
    }
    generateSummary(userId, platform, messages) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                let preparedMessageToSummary = '';
                const beforeSummary = yield this.shortTermStorage.getSummary({ userId, platform });
                if (beforeSummary) {
                    preparedMessageToSummary += beforeSummary + "\n";
                }
                const conversationText = messages
                    .map(msg => `${msg.messageType === 'human' ? 'Пользователь' : 'Ассистент'}: ${msg.content}`)
                    .join('\n');
                preparedMessageToSummary += conversationText;
                const systemPrompt = this.config.summary.systemPrompt;
                const response = yield this.summaryModel.invoke([
                    new messages_1.SystemMessage(systemPrompt),
                    new messages_1.HumanMessage(`Разговор для суммаризации:\n\n${preparedMessageToSummary}`)
                ]);
                const summary = response.content;
                this.logger.debug(`Создан summary для ${userId}: ${summary}`);
                return summary;
            }
            catch (error) {
                this.logger.error('Ошибка создания summary', error);
                return 'Краткая сводка недоступна';
            }
        });
    }
    extractAndStoreLongTermMemories(userId, platform, messages) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.config.longTerm.enabled)
                return;
            try {
                const humanMessages = messages
                    .filter(msg => msg instanceof messages_1.HumanMessage)
                    .map(msg => msg.content);
                if (humanMessages.length === 0)
                    return;
                const memories = yield this.extractor.extractMemories(humanMessages, userId, platform);
                for (const memory of memories) {
                    yield this.longTermStorage.store(memory);
                }
                if (memories.length > 0) {
                    this.logger.info(`Сохранено ${memories.length} новых воспоминаний для ${userId}`);
                }
            }
            catch (error) {
                this.logger.error('Ошибка извлечения долгосрочных воспоминаний', error);
            }
        });
    }
    getRelevantMemories(userId, messages, platform) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.config.longTerm.enabled)
                return [];
            try {
                const lastHumanMessage = messages
                    .filter(msg => msg instanceof messages_1.HumanMessage)
                    .pop();
                if (!lastHumanMessage)
                    return [];
                const query = lastHumanMessage.content;
                return yield this.longTermStorage.search(query, userId, platform, 3);
            }
            catch (error) {
                this.logger.error('Ошибка поиска релевантных воспоминаний', error);
                return [];
            }
        });
    }
}
exports.MemoryManager = MemoryManager;
