import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {IMessageQueue} from "@/modules/message/interfaces/IMessageQueue";

export class MessageQueueService implements IMessageQueue {
    constructor(private messageQueue: IMessageQueue) {
    }

    async add(message: IMessage): Promise<void> {
        await this.messageQueue.add(message)
        // console.log('Adding to queue:', Array.isArray(message) ? message.length : 1, 'messages');
    }
}