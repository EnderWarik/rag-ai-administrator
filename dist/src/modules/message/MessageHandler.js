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
exports.MessageHandler = void 0;
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
const messages_1 = require("@langchain/core/messages");
const DomainEvents_1 = require("../../modules/events/DomainEvents");
class MessageHandler {
    constructor(aiProcessor, adminService, userService, memoryManager, adapterManager) {
        this.aiProcessor = aiProcessor;
        this.adminService = adminService;
        this.userService = userService;
        this.memoryManager = memoryManager;
        this.adapterManager = adapterManager;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    handleMessage(message) {
        return __awaiter(this, void 0, void 0, function* () {
            const startTime = Date.now();
            yield this.userService.deleteUser(33);
            try {
                this.logger.debug("Начало обработки сообщения", {
                    userId: message.userId,
                    platform: message.platform,
                    messageLength: message.content.length
                });
                const user = yield this.getOrCreateUser(message);
                yield this.adminService.logUserMessage(user, message);
                if (yield this.handleOperatorMode(user, message)) {
                    return;
                }
                DomainEvents_1.DomainEvents.publish("ReceiveMessage", { user, message });
                const aiResponse = yield this.processWithAI(message, user.id);
                yield this.sendResponseToUser(message, aiResponse);
                yield this.adminService.logAIResponse(user, aiResponse);
                DomainEvents_1.DomainEvents.publish("ResponseMessage", { user, message: aiResponse });
                return;
            }
            catch (error) {
                const processingTime = Date.now() - startTime;
                this.logger.error("Ошибка обработки сообщения", error, {
                    userId: message.userId,
                    platform: message.platform,
                    processingTime
                });
                throw error;
            }
        });
    }
    getOrCreateUser(message) {
        return __awaiter(this, void 0, void 0, function* () {
            const dto = this.userService.createUserDtoFromMessage(message);
            let user = yield this.userService.findUser(dto);
            if (!user || !user.adminTelegramTopicId) {
                if (!user) {
                    user = yield this.userService.createUser(dto);
                    this.logger.info("Создан новый пользователь", {
                        userId: user.id,
                        platform: message.platform
                    });
                }
                const topicId = yield this.adminService.createUserTopic(user);
                user = yield this.userService.updateUser(user.id, {
                    adminTelegramTopicId: topicId,
                });
                const messageId = yield this.adminService.sendWelcomeMessage(user);
                yield this.userService.updateUser(user.id, { adminTelegramWelcomeMessageId: messageId });
                this.logger.debug("Настроен топик для пользователя", {
                    userId: user.id,
                    topicId
                });
            }
            return user;
        });
    }
    handleOperatorMode(user, message) {
        return __awaiter(this, void 0, void 0, function* () {
            if (user.isOperatorHandle && user.adminTelegramTopicId) {
                this.logger.info("Сообщение обрабатывается в режиме оператора", {
                    userId: user.id,
                    platform: message.platform
                });
                yield this.memoryManager.saveMessage(user.id, user.platform, new messages_1.HumanMessage(message.content));
                // await this.adminService.sendMessageToTopic(
                //     user.adminTelegramTopicId,
                //     message.content,
                //     "ошибка отправки сообщения клиента при работе оператора"
                // );
                return true;
            }
            return false;
        });
    }
    processWithAI(message, userId) {
        return __awaiter(this, void 0, void 0, function* () {
            const traceableProcessor = this.aiProcessor.createTraceableProcessor(message);
            const response = yield traceableProcessor(message, userId);
            this.logger.debug("AI обработка завершена", {
                userId,
                responseLength: response.length
            });
            return response;
        });
    }
    notifyAdminMessageReceived(user, message) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.adminService.logUserMessage(user, message);
                this.logger.debug("Админ уведомлен о получении сообщения", {
                    userId: user.id,
                    messageId: message.id
                });
            }
            catch (error) {
                this.logger.warn("Ошибка уведомления админа о получении сообщения", error);
            }
        });
    }
    sendResponseToUser(originalMessage, response) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.adapterManager.sendMessage(originalMessage.platform, originalMessage.chatId, response);
                this.logger.debug("Ответ отправлен пользователю", {
                    platform: originalMessage.platform,
                    chatId: originalMessage.chatId,
                    responseLength: response.length
                });
            }
            catch (error) {
                this.logger.error("Ошибка отправки ответа пользователю", error, {
                    platform: originalMessage.platform,
                    chatId: originalMessage.chatId,
                    messageId: originalMessage.id
                });
                throw error;
            }
        });
    }
}
exports.MessageHandler = MessageHandler;
