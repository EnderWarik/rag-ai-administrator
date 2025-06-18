import {Context} from "telegraf";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export class LocationMessageHandler extends AMessageHandler {
    canHandle(ctx: Context): boolean {
        return 'location' in ctx.message!;
    }

    getMessageType(): TelegramMessageEnum {
        return TelegramMessageEnum.LOCATION;
    }

    getContent(ctx: Context): string {
        const location = (ctx.message as any).location;
        return `${location.latitude},${location.longitude}`;
    }

    getAttachments(ctx: Context): any[] {
        return TelegramMetadataFactory.createLocationMetadata(ctx);
    }
}