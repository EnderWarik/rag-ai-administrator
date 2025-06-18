import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {IAttachment, IMessage} from "@/modules/adapters/interfaces/IMessage";
import {v4 as uuidv4} from "uuid";

export class WhatsAppContactHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'vcard';
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.CONTACT;
    }

    async getContent(message: Message): Promise<string> {
        const contactInfo = (message as any).vCards?.[0];
        return contactInfo?.displayName || 'Контакт';
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        return []; // Контакты не имеют вложений в классическом смысле
    }

    async handle(message: Message, contact: any, chat: any): Promise<IMessage> {
        const content = await this.getContent(message);
        const contactInfo = (message as any).vCards?.[0];

        // Создаем базовые метаданные и добавляем информацию о контакте
        const metadata = {
            ...this.createBaseMetadata(message, contact, chat),
            contact: {
                firstName: contactInfo?.firstName,
                lastName: contactInfo?.lastName,
                phoneNumber: contactInfo?.phoneNumber,
                vcard: contactInfo?.vcard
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