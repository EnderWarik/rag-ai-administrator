"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AMessageHandler = void 0;
const uuid_1 = require("uuid");
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
const IMessage_1 = require("../../../../modules/message/interfaces/IMessage");
class AMessageHandler {
    constructor(messageBuilder, platform) {
        this.messageBuilder = messageBuilder;
        this.platform = platform;
    }
    handle(ctx) {
        const baseMetadata = TelegramMetadataFactory_1.TelegramMetadataFactory.createBaseMetadata(ctx);
        const attachments = this.getAttachments(ctx);
        return this.messageBuilder
            .reset()
            .setId((0, uuid_1.v4)())
            .setPlatform(this.platform)
            .setType(this.mapTelegramToInternalType(this.getMessageType()))
            .setUserId(ctx.from.id.toString())
            .setChatId(ctx.chat.id.toString())
            .setContent(this.getContent(ctx))
            .setTimeSend(new Date())
            .setMetadata(Object.assign(Object.assign({}, baseMetadata), { attachments: attachments.length > 0 ? attachments : undefined }))
            .build();
    }
    mapTelegramToInternalType(tgType) {
        switch (tgType) {
            case TelegramMessageEnum_1.TelegramMessageEnum.TEXT:
            case TelegramMessageEnum_1.TelegramMessageEnum.LOCATION:
            case TelegramMessageEnum_1.TelegramMessageEnum.CONTACT:
                return IMessage_1.MessageTypeEnum.TEXT;
            case TelegramMessageEnum_1.TelegramMessageEnum.PHOTO:
            case TelegramMessageEnum_1.TelegramMessageEnum.STICKER:
                return IMessage_1.MessageTypeEnum.PHOTO;
            case TelegramMessageEnum_1.TelegramMessageEnum.VIDEO:
            case TelegramMessageEnum_1.TelegramMessageEnum.VIDEO_NOTE:
                return IMessage_1.MessageTypeEnum.VIDEO;
            case TelegramMessageEnum_1.TelegramMessageEnum.AUDIO:
            case TelegramMessageEnum_1.TelegramMessageEnum.VOICE:
                return IMessage_1.MessageTypeEnum.AUDIO;
            case TelegramMessageEnum_1.TelegramMessageEnum.DOCUMENT:
                return IMessage_1.MessageTypeEnum.DOCUMENT;
            case TelegramMessageEnum_1.TelegramMessageEnum.SYSTEM:
                return IMessage_1.MessageTypeEnum.SYSTEM;
            default:
                return IMessage_1.MessageTypeEnum.UNKNOWN;
        }
    }
}
exports.AMessageHandler = AMessageHandler;
