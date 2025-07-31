"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentMessageHandler = void 0;
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class DocumentMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'document' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.DOCUMENT;
    }
    getContent(ctx) {
        return ctx.message.caption || '';
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createDocumentMetadata(ctx);
    }
}
exports.DocumentMessageHandler = DocumentMessageHandler;
