import {IMessage, MessageTypeEnum} from "@/modules/adapters/interfaces/IMessage";
import {IMessageProcessor} from "@/modules/message/interfaces/IMessageProcessor";
import {IMessageQueue} from "@/modules/message/interfaces/IMessageQueue";
import {IMessageConverter} from "@/modules/message/interfaces/IMessageConverter";

export class MessageProcessor implements IMessageProcessor {
    constructor(private messageQueue: IMessageQueue, private messageConverter: IMessageConverter) {
    }

    async processMessage(message: IMessage): Promise<void> {
        const convertedContent = await this.messageConverter.convert(message);

        const processedMessage: IMessage = {
            ...message,
            content: convertedContent
        };

        await this.messageQueue.add(processedMessage);
    }

    async processMessageBatch(messages: IMessage[]): Promise<void> {
        if (messages.length === 0) {
            return;
        }

        if (messages.length === 1) {
            await this.processMessage(messages[0])
            return;
        }

        const processedContents: string[] = [];
        for (const message of messages) {
            const convertedContent = await this.messageConverter.convert(message);
            processedContents.push(convertedContent);
        }

        const combinedContent = `Пользователь написал несколько сообщений:\n${processedContents.join('\n')}`;

        const firstMessage = messages[0];
        const combinedMessage: IMessage = {
            ...firstMessage,
            id: `batch_${Date.now()}`,
            content: combinedContent,
            timeSend: messages[messages.length - 1].timeSend,
            type: MessageTypeEnum.TEXT
        };

        await this.messageQueue.add(combinedMessage);
    }
}