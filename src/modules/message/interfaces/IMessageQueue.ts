import {IMessage} from "@/modules/adapters/interfaces/IMessage";

export interface IMessageQueue {
    add(message: IMessage): Promise<void>;
}