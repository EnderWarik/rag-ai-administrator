"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TextMessageHandler = void 0;
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class TextMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'text' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.TEXT;
    }
    getContent(ctx) {
        return ctx.message.text;
    }
    getAttachments(ctx) {
        return [];
    }
}
exports.TextMessageHandler = TextMessageHandler;
