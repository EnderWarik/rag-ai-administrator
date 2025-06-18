import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {IMessageProcessor} from "@/modules/message/interfaces/IMessageProcessor";
import {IMessageQueue} from "@/modules/message/interfaces/IMessageQueue";

export class MessageProcessor implements IMessageProcessor {
    constructor(private messageQueue: IMessageQueue) {
    }

    async processMessage(message: IMessage): Promise<void> {
        await this.messageQueue.add(message);
    }

    async processMessageBatch(messages: IMessage[]): Promise<void> {
        await this.messageQueue.add(messages);
    }
}