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
exports.WhatsAppVoiceHandler = void 0;
const AWhatsAppMessageHandler_1 = require("./AWhatsAppMessageHandler");
const WhatsAppMessageEnum_1 = require("../../../../modules/adapters/whatsapp/enums/WhatsAppMessageEnum");
const IMessage_1 = require("../../../../modules/message/interfaces/IMessage");
class WhatsAppVoiceHandler extends AWhatsAppMessageHandler_1.AWhatsAppMessageHandler {
    canHandle(messageType) {
        return messageType === 'ptt'; // Push-to-talk (голосовые сообщения)
    }
    getMessageType() {
        return WhatsAppMessageEnum_1.WhatsAppMessageEnum.VOICE;
    }
    getContent(message) {
        return __awaiter(this, void 0, void 0, function* () {
            if (message.hasMedia) {
                try {
                    const media = yield message.downloadMedia();
                    if (media) {
                        return `[Голосовое сообщение: ${media.mimetype}]`;
                    }
                }
                catch (error) {
                    return '[Ошибка загрузки голосового сообщения]';
                }
            }
            return '[Голосовое сообщение]';
        });
    }
    getAttachments(message) {
        return __awaiter(this, void 0, void 0, function* () {
            const attachment = yield this.downloadMedia(message, IMessage_1.AttachmentTypeEnum.VOICE);
            return attachment ? [attachment] : [];
        });
    }
}
exports.WhatsAppVoiceHandler = WhatsAppVoiceHandler;
