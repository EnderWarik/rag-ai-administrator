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
exports.MessageConverter = void 0;
const IMessage_1 = require("../../modules/message/interfaces/IMessage");
class MessageConverter {
    convert(message) {
        return __awaiter(this, void 0, void 0, function* () {
            switch (message.type) {
                case IMessage_1.MessageTypeEnum.TEXT:
                    return this.processTextMessage(message);
                case IMessage_1.MessageTypeEnum.SYSTEM:
                    const text = this.processTextMessage(message);
                    return `Системное сообщение ${text}`;
                case IMessage_1.MessageTypeEnum.UNKNOWN:
                    return `Данный тип сообщения не известен: ${message.type}`;
                case IMessage_1.MessageTypeEnum.AUDIO:
                case IMessage_1.MessageTypeEnum.VIDEO:
                case IMessage_1.MessageTypeEnum.PHOTO:
                case IMessage_1.MessageTypeEnum.DOCUMENT:
                default:
                    return `Данный тип сообщения сейчас не поддерживается: ${message.type}`;
            }
        });
    }
    processTextMessage(message) {
        return message.content;
    }
}
exports.MessageConverter = MessageConverter;
