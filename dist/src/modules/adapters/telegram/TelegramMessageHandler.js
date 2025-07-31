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
exports.TelegramMessageHandler = void 0;
const TextMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/TextMessageHandler");
const PhotoMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/PhotoMessageHandler");
const VoiceMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/VoiceMessageHandler");
const AudioMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/AudioMessageHandler");
const VideoMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/VideoMessageHandler");
const DocumentMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/DocumentMessageHandler");
const VideoNoteMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/VideoNoteMessageHandler");
const StickerMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/StickerMessageHandler");
const LocationMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/LocationMessageHandler");
const ContactMessageHandler_1 = require("../../../modules/adapters/telegram/handlers/ContactMessageHandler");
const IMessage_1 = require("../../../modules/message/interfaces/IMessage");
class TelegramMessageHandler {
    constructor(messageBuffer, messageBuilder) {
        this.messageBuilder = messageBuilder;
        this.handlers = [];
        this.platform = IMessage_1.PlatformEnum.TELEGRAM;
        this.initializeHandlers();
        this.messageBuffer = messageBuffer;
    }
    setupHandlers() {
        this.handlers.forEach(handler => {
            this.bot.use((ctx, next) => __awaiter(this, void 0, void 0, function* () {
                if (ctx.message && handler.canHandle(ctx)) {
                    const message = handler.handle(ctx);
                    this.messageBuffer.addMessage(message.userId, message);
                    return;
                }
                yield next();
            }));
        });
    }
    setBot(bot) {
        this.bot = bot;
    }
    initializeHandlers() {
        this.handlers = [
            new TextMessageHandler_1.TextMessageHandler(this.messageBuilder, this.platform),
            new PhotoMessageHandler_1.PhotoMessageHandler(this.messageBuilder, this.platform),
            new VoiceMessageHandler_1.VoiceMessageHandler(this.messageBuilder, this.platform),
            new AudioMessageHandler_1.AudioMessageHandler(this.messageBuilder, this.platform),
            new VideoMessageHandler_1.VideoMessageHandler(this.messageBuilder, this.platform),
            new DocumentMessageHandler_1.DocumentMessageHandler(this.messageBuilder, this.platform),
            new VideoNoteMessageHandler_1.VideoNoteMessageHandler(this.messageBuilder, this.platform),
            new StickerMessageHandler_1.StickerMessageHandler(this.messageBuilder, this.platform),
            new LocationMessageHandler_1.LocationMessageHandler(this.messageBuilder, this.platform),
            new ContactMessageHandler_1.ContactMessageHandler(this.messageBuilder, this.platform)
        ];
    }
}
exports.TelegramMessageHandler = TelegramMessageHandler;
