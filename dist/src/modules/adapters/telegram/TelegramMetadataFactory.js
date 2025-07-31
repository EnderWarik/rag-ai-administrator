"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramMetadataFactory = void 0;
class TelegramMetadataFactory {
    static createBaseMetadata(ctx) {
        var _a, _b, _c, _d, _e, _f, _g;
        return {
            userName: (_a = ctx.from) === null || _a === void 0 ? void 0 : _a.username,
            fullName: this.getFullName(ctx.from),
            isGroup: ((_b = ctx.chat) === null || _b === void 0 ? void 0 : _b.type) !== 'private',
            replyToMessageId: (_e = (_d = (_c = ctx.message) === null || _c === void 0 ? void 0 : _c.reply_to_message) === null || _d === void 0 ? void 0 : _d.message_id) === null || _e === void 0 ? void 0 : _e.toString(),
            messageId: (_g = (_f = ctx.message) === null || _f === void 0 ? void 0 : _f.message_id) === null || _g === void 0 ? void 0 : _g.toString()
        };
    }
    static createPhotoMetadata(ctx) {
        const photo = ctx.message.photo;
        const largestPhoto = photo[photo.length - 1];
        return [{
                type: 'photo',
                fileId: largestPhoto.file_id,
                fileUniqueId: largestPhoto.file_unique_id,
                width: largestPhoto.width,
                height: largestPhoto.height,
                fileSize: largestPhoto.file_size
            }];
    }
    static createVoiceMetadata(ctx) {
        const voice = ctx.message.voice;
        return [{
                type: 'voice',
                fileId: voice.file_id,
                fileUniqueId: voice.file_unique_id,
                duration: voice.duration,
                mimeType: voice.mime_type,
                fileSize: voice.file_size
            }];
    }
    static createAudioMetadata(ctx) {
        const audio = ctx.message.audio;
        return [{
                type: 'audio',
                fileId: audio.file_id,
                fileUniqueId: audio.file_unique_id,
                duration: audio.duration,
                performer: audio.performer,
                title: audio.title,
                fileName: audio.file_name,
                mimeType: audio.mime_type,
                fileSize: audio.file_size
            }];
    }
    static createVideoMetadata(ctx) {
        const video = ctx.message.video;
        return [{
                type: 'video',
                fileId: video.file_id,
                fileUniqueId: video.file_unique_id,
                width: video.width,
                height: video.height,
                duration: video.duration,
                fileName: video.file_name,
                mimeType: video.mime_type,
                fileSize: video.file_size
            }];
    }
    static createDocumentMetadata(ctx) {
        const document = ctx.message.document;
        return [{
                type: 'document',
                fileId: document.file_id,
                fileUniqueId: document.file_unique_id,
                fileName: document.file_name,
                mimeType: document.mime_type,
                fileSize: document.file_size
            }];
    }
    static createVideoNoteMetadata(ctx) {
        const videoNote = ctx.message.video_note;
        return [{
                type: 'video_note',
                fileId: videoNote.file_id,
                fileUniqueId: videoNote.file_unique_id,
                length: videoNote.length,
                duration: videoNote.duration,
                fileSize: videoNote.file_size
            }];
    }
    static createStickerMetadata(ctx) {
        const sticker = ctx.message.sticker;
        return [{
                type: 'sticker',
                fileId: sticker.file_id,
                fileUniqueId: sticker.file_unique_id,
                width: sticker.width,
                height: sticker.height,
                isAnimated: sticker.is_animated,
                isVideo: sticker.is_video,
                setName: sticker.set_name,
                emoji: sticker.emoji,
                fileSize: sticker.file_size
            }];
    }
    static createLocationMetadata(ctx) {
        const location = ctx.message.location;
        return [{
                type: 'location',
                latitude: location.latitude,
                longitude: location.longitude,
                livePeriod: location.live_period,
                heading: location.heading,
                proximityAlertRadius: location.proximity_alert_radius
            }];
    }
    static createContactMetadata(ctx) {
        const contact = ctx.message.contact;
        return [{
                type: 'contact',
                phoneNumber: contact.phone_number,
                firstName: contact.first_name,
                lastName: contact.last_name,
                userId: contact.user_id,
                vcard: contact.vcard
            }];
    }
    static getFullName(user) {
        if (!user)
            return 'Аноним';
        const firstName = user.first_name || '';
        const lastName = user.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim();
        return fullName || user.username || 'Аноним';
    }
}
exports.TelegramMetadataFactory = TelegramMetadataFactory;
