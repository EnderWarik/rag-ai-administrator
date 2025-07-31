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
exports.RabbitMQConsumer = void 0;
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class RabbitMQConsumer {
    constructor(channel, messageHandler, queueName, consumerId) {
        this.isConsuming = false;
        this.consumerTag = null;
        //todo: вынести все в абстракции
        this.channel = channel;
        this.messageHandler = messageHandler;
        this.queueName = queueName;
        this.logger = LoggerFactory_1.LoggerFactory.create(`${this.constructor.name}-${consumerId || 'default'}`);
        this.consumerId = consumerId || `consumer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    start() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.isConsuming) {
                this.logger.warn('Consumer уже запущен');
                return;
            }
            try {
                yield this.channel.prefetch(1);
                const consumeResult = yield this.channel.consume(this.queueName, this.handleMessage.bind(this), {
                    noAck: false,
                    consumerTag: this.consumerId
                });
                this.consumerTag = consumeResult.consumerTag;
                this.isConsuming = true;
                this.logger.info(`Consumer запущен: ${this.consumerId}`);
            }
            catch (error) {
                this.logger.error('Ошибка запуска consumer', error);
                throw error;
            }
        });
    }
    stop() {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.isConsuming || !this.consumerTag) {
                this.logger.warn('Consumer не запущен');
                return;
            }
            try {
                yield this.channel.cancel(this.consumerTag);
                this.isConsuming = false;
                this.consumerTag = null;
                this.logger.info(`Consumer остановлен: ${this.consumerId}`);
            }
            catch (error) {
                this.logger.error('Ошибка остановки consumer', error);
                throw error;
            }
        });
    }
    getId() {
        return this.consumerId;
    }
    isActive() {
        return this.isConsuming;
    }
    handleMessage(msg) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            if (!msg) {
                this.logger.warn('Получено пустое сообщение');
                return;
            }
            const startTime = Date.now();
            try {
                const content = msg.content.toString();
                const messageType = (_a = msg.properties.headers) === null || _a === void 0 ? void 0 : _a.messageType;
                this.logger.debug(`Обработка сообщения типа: ${messageType}`, {
                    messageId: msg.properties.messageId,
                    consumerId: this.consumerId
                });
                if (messageType === 'batch') {
                    yield this.processBatchMessage(content);
                }
                else {
                    yield this.processSingleMessage(content);
                }
                this.channel.ack(msg);
                const processingTime = Date.now() - startTime;
                this.logger.debug(`Сообщение обработано за ${processingTime}ms`, {
                    messageId: msg.properties.messageId,
                    consumerId: this.consumerId
                });
            }
            catch (error) {
                this.logger.error('Ошибка обработки сообщения', error, {
                    messageId: msg.properties.messageId,
                    consumerId: this.consumerId
                });
                // Отклоняем сообщение и отправляем в DLQ
                this.channel.nack(msg, false, false);
            }
        });
    }
    processSingleMessage(content) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const messageData = JSON.parse(content);
                const message = {
                    id: messageData.id,
                    userId: messageData.userId,
                    chatId: messageData.chatId,
                    content: messageData.content,
                    platform: messageData.platform,
                    type: messageData.type,
                    timeSend: messageData.timestamp,
                    metadata: messageData.metadata
                };
                yield this.messageHandler.handleMessage(message);
            }
            catch (error) {
                this.logger.error('Ошибка обработки одиночного сообщения', error);
                throw error;
            }
        });
    }
    processBatchMessage(content) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const messages = content.split('\n').map(line => JSON.parse(line));
                for (const messageData of messages) {
                    const message = {
                        id: messageData.id,
                        userId: messageData.userId,
                        chatId: messageData.chatId,
                        content: messageData.content,
                        platform: messageData.platform,
                        type: messageData.type,
                        timeSend: messageData.timestamp,
                        metadata: messageData.metadata
                    };
                    yield this.messageHandler.handleMessage(message);
                }
            }
            catch (error) {
                this.logger.error('Ошибка обработки batch сообщений', error);
                throw error;
            }
        });
    }
}
exports.RabbitMQConsumer = RabbitMQConsumer;
