"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TypingIndicatorManager = void 0;
const DomainEvents_1 = require("../../../modules/events/DomainEvents");
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
class TypingIndicatorManager {
    constructor(bot) {
        this.typingInterval = null;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.bot = bot;
        this.subscribeEvents();
    }
    start(chatId, action = 'typing') {
        if (this.typingInterval) {
            this.logger.warn('TypingIndicator уже запущен');
            return;
        }
        this.logger.info(`Запуск индикатора ${action} для чата ${chatId}`);
        this.bot.telegram.sendChatAction(chatId, action).catch(err => this.logger.error('Ошибка sendChatAction', err));
        this.typingInterval = setInterval(() => {
            this.bot.telegram.sendChatAction(chatId, action).catch(err => this.logger.error('Ошибка sendChatAction', err));
        }, 4000);
    }
    stop(chatId) {
        if (!this.typingInterval) {
            this.logger.warn('TypingIndicator не запущен');
            return;
        }
        clearInterval(this.typingInterval);
        this.typingInterval = null;
        this.logger.info(`Индикатор печати остановлен для чата ${chatId}`);
    }
    subscribeEvents() {
        DomainEvents_1.DomainEvents.subscribe('ReceiveMessage', ({ user }) => this.start(user.chatId));
        DomainEvents_1.DomainEvents.subscribe('ResponseMessage', ({ user }) => this.stop(user.chatId));
    }
}
exports.TypingIndicatorManager = TypingIndicatorManager;
