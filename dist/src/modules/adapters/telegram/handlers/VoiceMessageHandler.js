"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceMessageHandler = void 0;
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class VoiceMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'voice' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.VOICE;
    }
    getContent(ctx) {
        return ctx.message.caption || '';
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createVoiceMetadata(ctx);
    }
}
exports.VoiceMessageHandler = VoiceMessageHandler;
