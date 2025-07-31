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
exports.WhatsAppContactHandler = void 0;
const AWhatsAppMessageHandler_1 = require("./AWhatsAppMessageHandler");
const WhatsAppMessageEnum_1 = require("../../../../modules/adapters/whatsapp/enums/WhatsAppMessageEnum");
const uuid_1 = require("uuid");
class WhatsAppContactHandler extends AWhatsAppMessageHandler_1.AWhatsAppMessageHandler {
    canHandle(messageType) {
        return messageType === 'vcard';
    }
    getMessageType() {
        return WhatsAppMessageEnum_1.WhatsAppMessageEnum.CONTACT;
    }
    getContent(message) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            const contactInfo = (_a = message.vCards) === null || _a === void 0 ? void 0 : _a[0];
            return (contactInfo === null || contactInfo === void 0 ? void 0 : contactInfo.displayName) || 'Контакт';
        });
    }
    getAttachments(message) {
        return __awaiter(this, void 0, void 0, function* () {
            return []; // Контакты не имеют вложений в классическом смысле
        });
    }
    handle(message, contact, chat) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            const content = yield this.getContent(message);
            const contactInfo = (_a = message.vCards) === null || _a === void 0 ? void 0 : _a[0];
            // Создаем базовые метаданные и добавляем информацию о контакте
            const metadata = Object.assign(Object.assign({}, this.createBaseMetadata(message, contact, chat)), { contact: {
                    firstName: contactInfo === null || contactInfo === void 0 ? void 0 : contactInfo.firstName,
                    lastName: contactInfo === null || contactInfo === void 0 ? void 0 : contactInfo.lastName,
                    phoneNumber: contactInfo === null || contactInfo === void 0 ? void 0 : contactInfo.phoneNumber,
                    vcard: contactInfo === null || contactInfo === void 0 ? void 0 : contactInfo.vcard
                } });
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
}
exports.WhatsAppContactHandler = WhatsAppContactHandler;
