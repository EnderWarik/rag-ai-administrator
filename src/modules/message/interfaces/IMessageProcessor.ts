import {IMessage} from "@/modules/adapters/interfaces/IMessage";

export interface IMessageProcessor {
    processMessage(message: IMessage): Promise<void>;

    processMessageBatch(messages: IMessage[]): Promise<void>;
}