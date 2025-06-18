import {Context} from "telegraf";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class VoiceMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'voice' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.VOICE;
    }

    getContent(ctx: Context): string {
        return (ctx.message as any).caption || '';
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createVoiceMetadata(ctx);
    }
}