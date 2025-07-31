"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContactMessageHandler = void 0;
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class ContactMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'contact' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.CONTACT;
    }
    getContent(ctx) {
        const contact = ctx.message.contact;
        return `${contact.first_name} ${contact.last_name || ''}`.trim();
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createContactMetadata(ctx);
    }
}
exports.ContactMessageHandler = ContactMessageHandler;
