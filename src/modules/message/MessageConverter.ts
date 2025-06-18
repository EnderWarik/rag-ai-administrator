import {IMessage, MessageTypeEnum} from "@/modules/adapters/interfaces/IMessage";
import {IMessageConverter} from "@/modules/message/interfaces/IMessageConverter";

export class MessageConverter implements IMessageConverter {
    async convert(message: IMessage): Promise<string> {
        switch (message.type) {
            case MessageTypeEnum.TEXT:
                return this.processTextMessage(message);

            case MessageTypeEnum.SYSTEM:
                const text = this.processTextMessage(message);
                return `Системное сообщение ${text}`;

            case MessageTypeEnum.UNKNOWN:
                return `Данный тип сообщения не известен: ${message.type}`;

            case MessageTypeEnum.AUDIO:
            case MessageTypeEnum.VIDEO:
            case MessageTypeEnum.PHOTO:
            case MessageTypeEnum.DOCUMENT:
            default:
                return `Данный тип сообщения сейчас не поддерживается: ${message.type}`;


        }
    }

    private processTextMessage(message: IMessage): string {
        return message.content;
    }
}