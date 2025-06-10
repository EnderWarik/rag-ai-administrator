export interface IMessage {
    id: string;
    platform: PlatformEnum | string;
    type: MessageEnum;
    userId: string;
    chatId: string;
    content: string;
    timestamp: Date;
    metadata?: {
        userName?: string;
        fullName?: string;
        isGroup?: boolean;
        replyToMessageId?: string;
        attachments?: any[];
        [key: string]: any;
    };
}

export enum MessageEnum {
    TEXT = "text",
    VIDEO = "video",
    AUDIO = "audio",

}

export enum PlatformEnum {
    TELEGRAM = "telegram",
    WHATSAPP = "whatsapp",
    CONSOLE = "console"
}