import {Context} from "telegraf";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {TelegramUser} from "@/modules/adapters/telegram/interfaces/TelegramUser";

export class TelegramMetadataFactory {
    static createBaseMetadata(ctx: Context): Partial<IMessage['metadata']> {
        return {
            userName: ctx.from?.username,
            fullName: this.getFullName(ctx.from),
            isGroup: ctx.chat?.type !== 'private',
            replyToMessageId: (ctx.message as any)?.reply_to_message?.message_id?.toString(),
            messageId: (ctx.message as any)?.message_id?.toString()
        };
    }

    static createPhotoMetadata(ctx: Context): any[] {
        const photo = (ctx.message as any).photo;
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

    static createVoiceMetadata(ctx: Context): any[] {
        const voice = (ctx.message as any).voice;

        return [{
            type: 'voice',
            fileId: voice.file_id,
            fileUniqueId: voice.file_unique_id,
            duration: voice.duration,
            mimeType: voice.mime_type,
            fileSize: voice.file_size
        }];
    }

    static createAudioMetadata(ctx: Context): any[] {
        const audio = (ctx.message as any).audio;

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

    static createVideoMetadata(ctx: Context): any[] {
        const video = (ctx.message as any).video;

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

    static createDocumentMetadata(ctx: Context): any[] {
        const document = (ctx.message as any).document;

        return [{
            type: 'document',
            fileId: document.file_id,
            fileUniqueId: document.file_unique_id,
            fileName: document.file_name,
            mimeType: document.mime_type,
            fileSize: document.file_size
        }];
    }

    static createVideoNoteMetadata(ctx: Context): any[] {
        const videoNote = (ctx.message as any).video_note;

        return [{
            type: 'video_note',
            fileId: videoNote.file_id,
            fileUniqueId: videoNote.file_unique_id,
            length: videoNote.length,
            duration: videoNote.duration,
            fileSize: videoNote.file_size
        }];
    }

    static createStickerMetadata(ctx: Context): any[] {
        const sticker = (ctx.message as any).sticker;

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

    static createLocationMetadata(ctx: Context): any[] {
        const location = (ctx.message as any).location;

        return [{
            type: 'location',
            latitude: location.latitude,
            longitude: location.longitude,
            livePeriod: location.live_period,
            heading: location.heading,
            proximityAlertRadius: location.proximity_alert_radius
        }];
    }

    static createContactMetadata(ctx: Context): any[] {
        const contact = (ctx.message as any).contact;

        return [{
            type: 'contact',
            phoneNumber: contact.phone_number,
            firstName: contact.first_name,
            lastName: contact.last_name,
            userId: contact.user_id,
            vcard: contact.vcard
        }];
    }

    private static getFullName(user: TelegramUser | undefined): string {
        if (!user) return 'Аноним';

        const firstName = user.first_name || '';
        const lastName = user.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim();
        return fullName || user.username || 'Аноним';
    }
}