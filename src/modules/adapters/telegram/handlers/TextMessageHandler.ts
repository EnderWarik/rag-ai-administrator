import {Context} from "telegraf";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class TextMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'text' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.TEXT;
    }

    getContent(ctx: Context): string {
        return (ctx.message as any).text;
    }

    getAttachments(ctx: Context): any[] {
        return [];
    }
}
