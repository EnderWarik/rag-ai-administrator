"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PlatformEnum = exports.MessageTypeEnum = exports.AttachmentTypeEnum = void 0;
var AttachmentTypeEnum;
(function (AttachmentTypeEnum) {
    AttachmentTypeEnum["IMAGE"] = "image";
    AttachmentTypeEnum["VIDEO"] = "video";
    AttachmentTypeEnum["AUDIO"] = "audio";
    AttachmentTypeEnum["VOICE"] = "voice";
    AttachmentTypeEnum["DOCUMENT"] = "document";
    AttachmentTypeEnum["STICKER"] = "sticker";
})(AttachmentTypeEnum || (exports.AttachmentTypeEnum = AttachmentTypeEnum = {}));
var MessageTypeEnum;
(function (MessageTypeEnum) {
    MessageTypeEnum["TEXT"] = "text";
    MessageTypeEnum["PHOTO"] = "photo";
    MessageTypeEnum["VIDEO"] = "video";
    MessageTypeEnum["AUDIO"] = "audio";
    MessageTypeEnum["DOCUMENT"] = "document";
    MessageTypeEnum["SYSTEM"] = "system";
    MessageTypeEnum["UNKNOWN"] = "unknown";
})(MessageTypeEnum || (exports.MessageTypeEnum = MessageTypeEnum = {}));
var PlatformEnum;
(function (PlatformEnum) {
    PlatformEnum["TELEGRAM"] = "telegram";
    PlatformEnum["WHATSAPP"] = "whatsapp";
    PlatformEnum["CONSOLE"] = "console";
})(PlatformEnum || (exports.PlatformEnum = PlatformEnum = {}));
