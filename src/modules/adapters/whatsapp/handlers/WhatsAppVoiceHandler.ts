import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "./AWhatsAppMessageHandler";
import {WhatsAppMessageEnum} from "@/modules/adapters/whatsapp/enums/WhatsAppMessageEnum";
import {AttachmentTypeEnum, IAttachment} from "@/modules/adapters/interfaces/IMessage";


export class WhatsAppVoiceHandler extends AWhatsAppMessageHandler {
    canHandle(messageType: string): boolean {
        return messageType === 'ptt'; // Push-to-talk (голосовые сообщения)
    }

    getMessageType(): WhatsAppMessageEnum {
        return WhatsAppMessageEnum.VOICE;
    }

    async getContent(message: Message): Promise<string> {
        if (message.hasMedia) {
            try {
                const media = await message.downloadMedia();
                if (media) {
                    return `[Голосовое сообщение: ${media.mimetype}]`;
                }
            } catch (error) {
                return '[Ошибка загрузки голосового сообщения]';
            }
        }

        return '[Голосовое сообщение]';
    }

    async getAttachments(message: Message): Promise<IAttachment[]> {
        const attachment = await this.downloadMedia(message, AttachmentTypeEnum.VOICE);
        return attachment ? [attachment] : [];
    }
}