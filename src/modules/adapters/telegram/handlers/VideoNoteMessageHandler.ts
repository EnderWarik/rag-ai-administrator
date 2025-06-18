import {Context} from "telegraf";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class VideoNoteMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'video_note' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.VIDEO_NOTE;
    }

    getContent(ctx: Context): string {
        return '';
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createVideoNoteMetadata(ctx);
    }
}