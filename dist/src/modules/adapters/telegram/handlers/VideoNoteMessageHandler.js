"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VideoNoteMessageHandler = void 0;
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class VideoNoteMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'video_note' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.VIDEO_NOTE;
    }
    getContent(ctx) {
        return '';
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createVideoNoteMetadata(ctx);
    }
}
exports.VideoNoteMessageHandler = VideoNoteMessageHandler;
