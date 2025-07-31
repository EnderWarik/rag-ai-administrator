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
exports.WhatsAppDocumentHandler = void 0;
const AWhatsAppMessageHandler_1 = require("./AWhatsAppMessageHandler");
const WhatsAppMessageEnum_1 = require("../../../../modules/adapters/whatsapp/enums/WhatsAppMessageEnum");
const IMessage_1 = require("../../../../modules/message/interfaces/IMessage");
class WhatsAppDocumentHandler extends AWhatsAppMessageHandler_1.AWhatsAppMessageHandler {
    canHandle(messageType) {
        return messageType === 'document';
    }
    getMessageType() {
        return WhatsAppMessageEnum_1.WhatsAppMessageEnum.DOCUMENT;
    }
    getContent(message) {
        return __awaiter(this, void 0, void 0, function* () {
            let content = message.body || '';
            if (message.hasMedia) {
                try {
                    const media = yield message.downloadMedia();
                    if (media) {
                        const docInfo = `[Документ: ${media.filename || media.mimetype}]`;
                        content += content ? `\n${docInfo}` : docInfo;
                    }
                }
                catch (error) {
                    const errorInfo = '[Ошибка загрузки документа]';
                    content += content ? `\n${errorInfo}` : errorInfo;
                }
            }
            return content;
        });
    }
    getAttachments(message) {
        return __awaiter(this, void 0, void 0, function* () {
            const attachment = yield this.downloadMedia(message, IMessage_1.AttachmentTypeEnum.DOCUMENT);
            return attachment ? [attachment] : [];
        });
    }
}
exports.WhatsAppDocumentHandler = WhatsAppDocumentHandler;
