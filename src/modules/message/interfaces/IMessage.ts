export interface IMessage {
    from: string;
    content: string;
    type: MessageType
}

type MessageType = "text" | "video" | "audio";