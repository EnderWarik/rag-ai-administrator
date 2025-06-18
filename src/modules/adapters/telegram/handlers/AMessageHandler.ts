import {Context} from "telegraf";
import {v4 as uuidv4} from "uuid";
import {IMessage, MessageTypeEnum, PlatformEnum} from "@/modules/adapters/interfaces/IMessage";
import {MessageBuilder} from "@/modules/message/MessageBuilder";
import {TelegramMetadataFactory} from "@/modules/adapters/telegram/TelegramMetadataFactory";
import {TelegramMessageEnum} from "@/modules/adapters/telegram/enums/TelegramMessageEnum";

export abstract class AMessageHandler {
    protected messageBuilder: MessageBuilder;
    protected platform: PlatformEnum;

    constructor(messageBuilder: MessageBuilder, platform: PlatformEnum) {
        this.messageBuilder = messageBuilder;
        this.platform = platform;
    }

    abstract canHandle(ctx: Context): boolean;

    abstract getMessageType(): TelegramMessageEnum;

    abstract getContent(ctx: Context): string;

    abstract getAttachments(ctx: Context): any[];

    handle(ctx: Context): IMessage {
        const baseMetadata = TelegramMetadataFactory.createBaseMetadata(ctx);
        const attachments = this.getAttachments(ctx);

        return this.messageBuilder
            .reset()
            .setId(uuidv4())
            .setPlatform(this.platform)
            .setType(this.mapTelegramToInternalType(this.getMessageType()))
            .setUserId(ctx.from!.id.toString())
            .setChatId(ctx.chat!.id.toString())
            .setContent(this.getContent(ctx))
            .setTimeSend(new Date())
            .setMetadata({
                ...baseMetadata,
                attachments: attachments.length > 0 ? attachments : undefined
            })
            .build();
    }

    private mapTelegramToInternalType(
        tgType: TelegramMessageEnum
    ): MessageTypeEnum {
        switch (tgType) {
            case TelegramMessageEnum.TEXT:
            case TelegramMessageEnum.LOCATION:
            case TelegramMessageEnum.CONTACT:

                return MessageTypeEnum.TEXT;

            case TelegramMessageEnum.PHOTO:
            case TelegramMessageEnum.STICKER:
                return MessageTypeEnum.PHOTO;

            case TelegramMessageEnum.VIDEO:
            case TelegramMessageEnum.VIDEO_NOTE:
                return MessageTypeEnum.VIDEO;

            case TelegramMessageEnum.AUDIO:
            case TelegramMessageEnum.VOICE:
                return MessageTypeEnum.AUDIO;

            case TelegramMessageEnum.DOCUMENT:
                return MessageTypeEnum.DOCUMENT;

            case TelegramMessageEnum.SYSTEM:
                return MessageTypeEnum.SYSTEM;

            default:
                return MessageTypeEnum.UNKNOWN;
        }
    }
}