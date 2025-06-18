import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {IAttachment, IMessage} from "@/modules/adapters/interfaces/IMessage";
import {v4 as uuidv4} from 'uuid';

export class WhatsAppLocationHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'location';
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.LOCATION;
    }

    async getContent(message: Message): Promise<string> {
        const location = (message as any).location;
        return `${location.latitude},${location.longitude}`;
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        return []; // Геолокация не имеет вложений
    }

    async handle(message: Message, contact: any, chat: any): Promise<IMessage> {
        const content = await this.getContent(message);
        const location = (message as any).location;

        // Создаем базовые метаданные и добавляем информацию о геолокации
        const metadata = {
            ...this.createBaseMetadata(message, contact, chat),
            location: {
                latitude: location.latitude,
                longitude: location.longitude,
                address: location.description
            }
        };

        return this.messageBuilder
            .reset()
            .setId(uuidv4())
            .setPlatform(this.platform)
            .setType(this.mapWhatsAppToInternalType(this.getMessageType()))
            .setUserId(contact.number)
            .setChatId(chat.id._serialized || contact.number)
            .setContent(content)
            .setTimestamp(message.timestamp)
            .setMetadata(metadata)
            .build();
    }
}