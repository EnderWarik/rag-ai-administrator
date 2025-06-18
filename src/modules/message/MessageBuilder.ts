import {IMessage, MessageTypeEnum, PlatformEnum} from "@/modules/adapters/interfaces/IMessage";

export class MessageBuilder {
    private message: Partial<IMessage> = {};

    setId(id: string): MessageBuilder {
        this.message.id = id;
        return this;
    }

    setPlatform(platform: PlatformEnum): MessageBuilder {
        this.message.platform = platform;
        return this;
    }

    setType(type: MessageTypeEnum): MessageBuilder {
        this.message.type = type;
        return this;
    }

    setUserId(userId: string): MessageBuilder {
        this.message.userId = userId;
        return this;
    }

    setChatId(chatId: string): MessageBuilder {
        this.message.chatId = chatId;
        return this;
    }

    setContent(content: string): MessageBuilder {
        this.message.content = content;
        return this;
    }

    setTimeSend(timeSend: Date): MessageBuilder {
        this.message.timeSend = timeSend;
        return this;
    }

    setMetadata(metadata: IMessage['metadata']): MessageBuilder {
        this.message.metadata = metadata;
        return this;
    }

    addMetadata(key: string, value: any): MessageBuilder {
        if (!this.message.metadata) {
            this.message.metadata = {};
        }
        this.message.metadata[key] = value;
        return this;
    }

    setTimestamp(timestamp: number): MessageBuilder {
        this.message.timeSend = new Date(timestamp * 1000);
        return this;
    }


    build(): IMessage {
        if (!this.message.id
            || !this.message.platform
            || !this.message.type
            || !this.message.userId
            || !this.message.chatId
            || this.message.content === undefined
            || !this.message.timeSend
        ) {

            throw new Error('Missing required message fields');
        }
        return this.message as IMessage;
    }

    reset(): MessageBuilder {
        this.message = {};
        return this;
    }
}