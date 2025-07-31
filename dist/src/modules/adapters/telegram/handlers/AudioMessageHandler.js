"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AudioMessageHandler = void 0;
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class AudioMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'audio' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.AUDIO;
    }
    getContent(ctx) {
        return ctx.message.caption || '';
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createAudioMetadata(ctx);
    }
}
exports.AudioMessageHandler = AudioMessageHandler;
