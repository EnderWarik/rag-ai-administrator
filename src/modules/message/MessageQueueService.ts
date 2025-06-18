import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {IMessageQueue} from "@/modules/message/interfaces/IMessageQueue";

export class MessageQueueService implements IMessageQueue {
    async add(message: IMessage | IMessage[]): Promise<void> {
        console.log('Adding to queue:', Array.isArray(message) ? message.length : 1, 'messages');
    }
}