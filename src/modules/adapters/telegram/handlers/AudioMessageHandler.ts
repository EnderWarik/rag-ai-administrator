import {Context} from "telegraf";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class AudioMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'audio' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.AUDIO;
    }

    getContent(ctx: Context): string {
        return (ctx.message as any).caption || '';
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createAudioMetadata(ctx);
    }
}