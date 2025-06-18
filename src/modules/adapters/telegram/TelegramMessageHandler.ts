import {AMessageHandler} from "@/modules/adapters/telegram/handlers/AMessageHandler";
import {Context} from "telegraf";
import {Update} from "telegraf/typings/core/types/typegram";
import {TextMessageHandler} from "@/modules/adapters/telegram/handlers/TextMessageHandler";
import {PhotoMessageHandler} from "@/modules/adapters/telegram/handlers/PhotoMessageHandler";
import {VoiceMessageHandler} from "@/modules/adapters/telegram/handlers/VoiceMessageHandler";
import {AudioMessageHandler} from "@/modules/adapters/telegram/handlers/AudioMessageHandler";
import {VideoMessageHandler} from "@/modules/adapters/telegram/handlers/VideoMessageHandler";
import {DocumentMessageHandler} from "@/modules/adapters/telegram/handlers/DocumentMessageHandler";
import {VideoNoteMessageHandler} from "@/modules/adapters/telegram/handlers/VideoNoteMessageHandler";
import {StickerMessageHandler} from "@/modules/adapters/telegram/handlers/StickerMessageHandler";
import {LocationMessageHandler} from "@/modules/adapters/telegram/handlers/LocationMessageHandler";
import {ContactMessageHandler} from "@/modules/adapters/telegram/handlers/ContactMessageHandler";
import {PlatformEnum} from "@/modules/adapters/interfaces/IMessage";
import {MessageBuilder} from "@/modules/message/MessageBuilder";
import {IMessageBuffer} from "@/modules/message/interfaces/IMessageBuffer";

export class TelegramMessageHandler {
    private handlers: AMessageHandler[] = [];
    private messageBuffer: IMessageBuffer;
    private bot: any;
    private platform: PlatformEnum = PlatformEnum.TELEGRAM

    constructor(
        messageBuffer: IMessageBuffer,
        private messageBuilder: MessageBuilder
    ) {
        this.initializeHandlers();
        this.messageBuffer = messageBuffer
    }

    setupHandlers(): void {
        this.handlers.forEach(handler => {
            this.bot.use(async (ctx: Context<Update>, next: () => any) => {
                if (ctx.message && handler.canHandle(ctx)) {
                    const message = handler.handle(ctx);
                    this.messageBuffer.addMessage(message.userId, message);
                    return;
                }
                await next();
            });
        });
    }

    setBot(bot: any): void {
        this.bot = bot;
    }

    private initializeHandlers(): void {
        this.handlers = [
            new TextMessageHandler(this.messageBuilder, this.platform),
            new PhotoMessageHandler(this.messageBuilder, this.platform),
            new VoiceMessageHandler(this.messageBuilder, this.platform),
            new AudioMessageHandler(this.messageBuilder, this.platform),
            new VideoMessageHandler(this.messageBuilder, this.platform),
            new DocumentMessageHandler(this.messageBuilder, this.platform),
            new VideoNoteMessageHandler(this.messageBuilder, this.platform),
            new StickerMessageHandler(this.messageBuilder, this.platform),
            new LocationMessageHandler(this.messageBuilder, this.platform),
            new ContactMessageHandler(this.messageBuilder, this.platform)
        ];
    }
}