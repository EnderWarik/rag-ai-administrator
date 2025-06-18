import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {AttachmentTypeEnum, IAttachment} from "@/modules/adapters/interfaces/IMessage";

export class WhatsAppAudioHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'audio';
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.AUDIO;
    }

    async getContent(message: Message): Promise<string> {
        let content = message.body || '';

        if (message.hasMedia) {
            try {
                const media = await message.downloadMedia();
                if (media) {
                    content += content ? `\n[Аудио: ${media.mimetype}]` : `[Аудио: ${media.mimetype}]`;
                }
            } catch (error) {
                content += content ? '\n[Ошибка загрузки аудио]' : '[Ошибка загрузки аудио]';
            }
        }

        return content;
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        const attachment = await this.downloadMedia(message, AttachmentTypeEnum.AUDIO);
        return attachment ? [attachment] : [];
    }
}