"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PhotoMessageHandler = void 0;
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class PhotoMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'photo' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.PHOTO;
    }
    getContent(ctx) {
        return ctx.message.caption || '';
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createPhotoMetadata(ctx);
    }
}
exports.PhotoMessageHandler = PhotoMessageHandler;
