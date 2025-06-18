import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {IAttachment} from "@/modules/adapters/interfaces/IMessage";

export class WhatsAppTextHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'chat';
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.TEXT;
    }

    async getContent(message: Message): Promise<string> {
        return message.body || '';
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        return [];
    }
}