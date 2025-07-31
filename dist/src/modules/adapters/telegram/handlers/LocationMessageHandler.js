"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocationMessageHandler = void 0;
const TelegramMetadataFactory_1 = require("../../../../modules/adapters/telegram/TelegramMetadataFactory");
const AMessageHandler_1 = require("../../../../modules/adapters/telegram/handlers/AMessageHandler");
const TelegramMessageEnum_1 = require("../../../../modules/adapters/telegram/enums/TelegramMessageEnum");
class LocationMessageHandler extends AMessageHandler_1.AMessageHandler {
    canHandle(ctx) {
        return 'location' in ctx.message;
    }
    getMessageType() {
        return TelegramMessageEnum_1.TelegramMessageEnum.LOCATION;
    }
    getContent(ctx) {
        const location = ctx.message.location;
        return `${location.latitude},${location.longitude}`;
    }
    getAttachments(ctx) {
        return TelegramMetadataFactory_1.TelegramMetadataFactory.createLocationMetadata(ctx);
    }
}
exports.LocationMessageHandler = LocationMessageHandler;
