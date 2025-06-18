import {IMessage} from "@/modules/message/interfaces/IMessage";

export interface IMessageQueue {
    add(message: IMessage): Promise<void>;
}