import {Context} from "telegraf";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class StickerMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'sticker' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.STICKER;
    }

    getContent(ctx: Context): string {
        return (ctx.message as any).sticker.emoji || '';
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createStickerMetadata(ctx);
    }
}