import {Context} from "telegraf";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class VideoMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'video' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.VIDEO;
    }

    getContent(ctx: Context): string {
        return (ctx.message as any).caption || '';
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createVideoMetadata(ctx);
    }
}