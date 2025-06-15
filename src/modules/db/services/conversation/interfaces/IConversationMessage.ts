export interface ConversationMessage {
    messageType: messageTypeEnum;
    content: string;
    timeSend: Date;
    metadata: any;
}

export enum messageTypeEnum {
    HUMAN = "human",
    AI = "ai"
}
