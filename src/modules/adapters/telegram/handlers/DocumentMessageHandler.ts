import {Context} from "telegraf";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class DocumentMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'document' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.DOCUMENT;
    }

    getContent(ctx: Context): string {
        return (ctx.message as any).caption || '';
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createDocumentMetadata(ctx);
    }
}