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
exports.WhatsAppMessageHandler = void 0;
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
const WhatsAppTextHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppTextHandler");
const WhatsAppImageHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppImageHandler");
const WhatsAppAudioHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppAudioHandler");
const WhatsAppVoiceHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppVoiceHandler");
const WhatsAppVideoHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppVideoHandler");
const WhatsAppDocumentHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppDocumentHandler");
const WhatsAppLocationHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppLocationHandler");
const WhatsAppContactHandler_1 = require("../../../modules/adapters/whatsapp/handlers/WhatsAppContactHandler");
const IMessage_1 = require("../../../modules/message/interfaces/IMessage");
class WhatsAppMessageHandler {
    constructor(messageBuilder, messageBuffer) {
        this.messageBuilder = messageBuilder;
        this.messageBuffer = messageBuffer;
        this.handlers = [];
        this.platform = IMessage_1.PlatformEnum.WHATSAPP;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name),
            this.initializeHandlers();
    }
    processMessage(message) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                if (message.fromMe) {
                    return;
                }
                const chat = yield message.getChat();
                if (chat.isGroup) {
                    this.logger.debug('Игнорируем сообщение из группы');
                    return;
                }
                const contact = yield message.getContact();
                const handler = this.handlers.find(h => h.canHandle(message.type));
                if (!handler) {
                    this.logger.warn(`Неподдерживаемый тип сообщения: ${message.type}`);
                    return;
                }
                const unifiedMessage = yield handler.handle(message, contact, chat);
                this.messageBuffer.addMessage(unifiedMessage.userId, unifiedMessage);
            }
            catch (error) {
                this.logger.error('Ошибка обработки входящего сообщения:', error);
                throw error;
            }
        });
    }
    initializeHandlers() {
        this.handlers = [
            new WhatsAppTextHandler_1.WhatsAppTextHandler(this.messageBuilder, this.platform),
            new WhatsAppImageHandler_1.WhatsAppImageHandler(this.messageBuilder, this.platform),
            new WhatsAppAudioHandler_1.WhatsAppAudioHandler(this.messageBuilder, this.platform),
            new WhatsAppVoiceHandler_1.WhatsAppVoiceHandler(this.messageBuilder, this.platform),
            new WhatsAppVideoHandler_1.WhatsAppVideoHandler(this.messageBuilder, this.platform),
            new WhatsAppDocumentHandler_1.WhatsAppDocumentHandler(this.messageBuilder, this.platform),
            new WhatsAppLocationHandler_1.WhatsAppLocationHandler(this.messageBuilder, this.platform),
            new WhatsAppContactHandler_1.WhatsAppContactHandler(this.messageBuilder, this.platform)
        ];
    }
}
exports.WhatsAppMessageHandler = WhatsAppMessageHandler;
