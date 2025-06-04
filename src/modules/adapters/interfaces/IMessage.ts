export interface IMessage {
    id: string;
    platform:  PlatformType | string;
    type: MessageType;
    userId: string;
    chatId: string;
    content: string;
    timestamp: Date;
    metadata?: {
        userName?: string;
        isGroup?: boolean;
        replyToMessageId?: string;
        attachments?: any[];
        [key: string]: any;
    };
}

type MessageType = "text" | "video" | "audio";

type PlatformType = 'telegram' | 'whatsapp' | 'console';