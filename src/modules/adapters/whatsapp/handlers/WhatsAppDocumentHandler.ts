import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {AttachmentTypeEnum, IAttachment} from "@/modules/adapters/interfaces/IMessage";

export class WhatsAppDocumentHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'document';
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.DOCUMENT;
    }

    async getContent(message: Message): Promise<string> {
        let content = message.body || '';

        if (message.hasMedia) {
            try {
                const media = await message.downloadMedia();
                if (media) {
                    const docInfo = `[Документ: ${media.filename || media.mimetype}]`;
                    content += content ? `\n${docInfo}` : docInfo;
                }
            } catch (error) {
                const errorInfo = '[Ошибка загрузки документа]';
                content += content ? `\n${errorInfo}` : errorInfo;
            }
        }

        return content;
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        const attachment = await this.downloadMedia(message, AttachmentTypeEnum.DOCUMENT);
        return attachment ? [attachment] : [];
    }
}