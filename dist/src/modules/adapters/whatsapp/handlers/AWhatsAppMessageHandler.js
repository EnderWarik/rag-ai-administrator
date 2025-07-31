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
exports.AWhatsAppMessageHandler = void 0;
const uuid_1 = require("uuid");
const WhatsAppMessageEnum_1 = require("../../../../modules/adapters/whatsapp/enums/WhatsAppMessageEnum");
const IMessage_1 = require("../../../../modules/message/interfaces/IMessage");
class AWhatsAppMessageHandler {
    constructor(messageBuilder, platform) {
        this.messageBuilder = messageBuilder;
        this.platform = platform;
    }
    handle(message, contact, chat) {
        return __awaiter(this, void 0, void 0, function* () {
            const content = yield this.getContent(message);
            const attachments = yield this.getAttachments(message);
            const metadata = this.createBaseMetadata(message, contact, chat, attachments);
            return this.messageBuilder
                .reset()
                .setId((0, uuid_1.v4)())
                .setPlatform(this.platform)
                .setType(this.mapWhatsAppToInternalType(this.getMessageType()))
                .setUserId(contact.number)
                .setChatId(chat.id._serialized || contact.number)
                .setContent(content)
                .setTimestamp(message.timestamp)
                .setMetadata(metadata)
                .build();
        });
    }
    createBaseMetadata(message, contact, chat, attachments = []) {
        return Object.assign({ userName: contact.pushname, fullName: contact.name || contact.pushname, messageId: message.id._serialized, isGroup: chat.isGroup, platformSpecific: {
                originalMessageType: message.type,
                hasMedia: message.hasMedia
            } }, (attachments.length > 0 && { attachments }));
    }
    downloadMedia(message, attachmentType) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!message.hasMedia)
                return null;
            try {
                const media = yield message.downloadMedia();
                if (!media)
                    return null;
                return {
                    id: (0, uuid_1.v4)(),
                    type: attachmentType,
                    mimeType: media.mimetype,
                    fileName: media.filename,
                    fileSize: media.data.length,
                    metadata: {
                        base64Data: media.data,
                        filename: media.filename
                    }
                };
            }
            catch (error) {
                console.error('Ошибка загрузки медиа:', error);
                return null;
            }
        });
    }
    mapWhatsAppToInternalType(waType) {
        switch (waType) {
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.TEXT:
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.LOCATION:
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.CONTACT:
                return IMessage_1.MessageTypeEnum.TEXT;
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.PHOTO:
                return IMessage_1.MessageTypeEnum.PHOTO;
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.AUDIO:
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.VOICE:
                return IMessage_1.MessageTypeEnum.AUDIO;
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.VIDEO:
                return IMessage_1.MessageTypeEnum.VIDEO;
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.DOCUMENT:
                return IMessage_1.MessageTypeEnum.DOCUMENT;
            case WhatsAppMessageEnum_1.WhatsAppMessageEnum.SYSTEM:
                return IMessage_1.MessageTypeEnum.SYSTEM;
            default:
                return IMessage_1.MessageTypeEnum.UNKNOWN;
        }
    }
}
exports.AWhatsAppMessageHandler = AWhatsAppMessageHandler;
