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
exports.MessageProcessor = void 0;
const IMessage_1 = require("../../modules/message/interfaces/IMessage");
class MessageProcessor {
    constructor(messageQueue, messageConverter) {
        this.messageQueue = messageQueue;
        this.messageConverter = messageConverter;
    }
    processMessage(message) {
        return __awaiter(this, void 0, void 0, function* () {
            const convertedContent = yield this.messageConverter.convert(message);
            const processedMessage = Object.assign(Object.assign({}, message), { content: convertedContent });
            yield this.messageQueue.add(processedMessage);
        });
    }
    processMessageBatch(messages) {
        return __awaiter(this, void 0, void 0, function* () {
            if (messages.length === 0) {
                return;
            }
            if (messages.length === 1) {
                yield this.processMessage(messages[0]);
                return;
            }
            const processedContents = [];
            for (const message of messages) {
                const convertedContent = yield this.messageConverter.convert(message);
                processedContents.push(convertedContent);
            }
            const combinedContent = `Пользователь написал несколько сообщений:\n${processedContents.join('\n')}`;
            const firstMessage = messages[0];
            const combinedMessage = Object.assign(Object.assign({}, firstMessage), { id: `batch_${Date.now()}`, content: combinedContent, timeSend: messages[messages.length - 1].timeSend, type: IMessage_1.MessageTypeEnum.TEXT });
            yield this.messageQueue.add(combinedMessage);
        });
    }
}
exports.MessageProcessor = MessageProcessor;
