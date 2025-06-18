import {IMessage} from "@/modules/adapters/interfaces/IMessage";

export interface IMessageConverter {
    convert(message: IMessage): Promise<string>;
}