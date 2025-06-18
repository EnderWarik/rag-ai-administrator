import {IMessage} from "@/modules/message/interfaces/IMessage";


export interface IMessageConverter {
    convert(message: IMessage): Promise<string>;
}