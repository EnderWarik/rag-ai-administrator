export interface ConversationMessage {
    messageType: messageTypeEnum;
    content: string;
    timestamp: Date;
    metadata: any;
}

export enum messageTypeEnum {
    HUMAN = "human",
    AI = "ai"
}
