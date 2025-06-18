import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {AttachmentTypeEnum, IAttachment} from "@/modules/adapters/interfaces/IMessage";

export class WhatsAppImageHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'image';
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.PHOTO;
    }

    async getContent(message: Message): Promise<string> {
        let content = message.body || '';

        if (message.hasMedia) {
            try {
                const media = await message.downloadMedia();
                if (media) {
                    content += content ? `\n[Изображение: ${media.mimetype}]` : `[Изображение: ${media.mimetype}]`;
                }
            } catch (error) {
                content += content ? '\n[Ошибка загрузки изображения]' : '[Ошибка загрузки изображения]';
            }
        }

        return content;
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        const attachment = await this.downloadMedia(message, AttachmentTypeEnum.IMAGE);
        return attachment ? [attachment] : [];
    }
}