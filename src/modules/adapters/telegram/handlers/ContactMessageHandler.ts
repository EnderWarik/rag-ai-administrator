import {Context} from "telegraf";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class ContactMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'contact' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.CONTACT;
    }

    getContent(ctx: Context): string {
        const contact = (ctx.message as any).contact;
        return `${contact.first_name} ${contact.last_name || ''}`.trim();
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createContactMetadata(ctx);
    }
}