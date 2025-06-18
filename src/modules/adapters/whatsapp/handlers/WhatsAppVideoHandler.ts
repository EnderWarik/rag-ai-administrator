import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {AttachmentTypeEnum, IAttachment} from "@/modules/adapters/interfaces/IMessage";

export class WhatsAppVideoHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'video';
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.VIDEO;
    }

    async getContent(message: Message): Promise<string> {
        let content = message.body || '';

        if (message.hasMedia) {
            try {
                const media = await message.downloadMedia();
                if (media) {
                    content += content ? `\n[Видео: ${media.mimetype}]` : `[Видео: ${media.mimetype}]`;
                }
            } catch (error) {
                content += content ? '\n[Ошибка загрузки видео]' : '[Ошибка загрузки видео]';
            }
        }

        return content;
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        const attachment = await this.downloadMedia(message, AttachmentTypeEnum.VIDEO);
        return attachment ? [attachment] : [];
    }
}