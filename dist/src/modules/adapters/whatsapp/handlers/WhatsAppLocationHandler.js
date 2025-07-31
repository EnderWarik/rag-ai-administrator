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
exports.WhatsAppLocationHandler = void 0;
const AWhatsAppMessageHandler_1 = require("./AWhatsAppMessageHandler");
const WhatsAppMessageEnum_1 = require("../../../../modules/adapters/whatsapp/enums/WhatsAppMessageEnum");
const uuid_1 = require("uuid");
class WhatsAppLocationHandler extends AWhatsAppMessageHandler_1.AWhatsAppMessageHandler {
    canHandle(messageType) {
        return messageType === 'location';
    }
    getMessageType() {
        return WhatsAppMessageEnum_1.WhatsAppMessageEnum.LOCATION;
    }
    getContent(message) {
        return __awaiter(this, void 0, void 0, function* () {
            const location = message.location;
            return `${location.latitude},${location.longitude}`;
        });
    }
    getAttachments(message) {
        return __awaiter(this, void 0, void 0, function* () {
            return []; // Геолокация не имеет вложений
        });
    }
    handle(message, contact, chat) {
        return __awaiter(this, void 0, void 0, function* () {
            const content = yield this.getContent(message);
            const location = message.location;
            // Создаем базовые метаданные и добавляем информацию о геолокации
            const metadata = Object.assign(Object.assign({}, this.createBaseMetadata(message, contact, chat)), { location: {
                    latitude: location.latitude,
                    longitude: location.longitude,
                    address: location.description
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
exports.WhatsAppLocationHandler = WhatsAppLocationHandler;
