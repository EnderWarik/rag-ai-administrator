"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StickerMessageHandler = void 0;
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class StickerMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'sticker' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.STICKER;
    }
    getContent(ctx) {
        return ctx.message.sticker.emoji || '';
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createStickerMetadata(ctx);
    }
}
exports.StickerMessageHandler = StickerMessageHandler;
