import {Message} from "whatsapp-web.js";
import {AWhatsAppMessageHandler} from "@/modules/adapters/whatsapp/handlers/AWhatsAppMessageHandler";
import {IMessageBuffer} from "@/modules/message/interfaces/IMessageBuffer";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {WhatsAppTextHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppTextHandler";
import {PlatformEnum} from "@/modules/adapters/interfaces/IMessage";
import {WhatsAppImageHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppImageHandler";
import {WhatsAppAudioHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppAudioHandler";
import {WhatsAppVoiceHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppVoiceHandler";
import {WhatsAppVideoHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppVideoHandler";
import {WhatsAppDocumentHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppDocumentHandler";
import {WhatsAppLocationHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppLocationHandler";
import {WhatsAppContactHandler} from "@/modules/adapters/whatsapp/handlers/WhatsAppContactHandler";
import {MessageBuilder} from "@/modules/message/MessageBuilder";
import {Logger} from "@/modules/logger/Logger";

export class WhatsAppMessageHandler {
    private handlers: AWhatsAppMessageHandler[] = [];
    private platform: PlatformEnum = PlatformEnum.WHATSAPP
    private logger: Logger

    constructor(
        private messageBuilder: MessageBuilder,
        private messageBuffer: IMessageBuffer
    ) {
        this.logger = LoggerFactory.create(this.constructor.name),
            this.initializeHandlers();
    }

    async processMessage(message: Message): Promise<void> {
        try {
            if (message.fromMe) {
                return;
            }

            const chat = await message.getChat();
            if (chat.isGroup) {
                this.logger.debug('Игнорируем сообщение из группы');
                return;
            }

            const contact = await message.getContact();

            const handler = this.handlers.find(h => h.canHandle(message.type));

            if (!handler) {
                this.logger.warn(`Неподдерживаемый тип сообщения: ${message.type}`);
                return;
            }

            const unifiedMessage = await handler.handle(message, contact, chat);

            this.messageBuffer.addMessage(unifiedMessage.userId, unifiedMessage);

        } catch (error) {
            this.logger.error('Ошибка обработки входящего сообщения:', error as Error);
            throw error;
        }
    }

    private initializeHandlers(): void {
        this.handlers = [
            new WhatsAppTextHandler(this.messageBuilder, this.platform),
            new WhatsAppImageHandler(this.messageBuilder, this.platform),
            new WhatsAppAudioHandler(this.messageBuilder, this.platform),
            new WhatsAppVoiceHandler(this.messageBuilder, this.platform),
            new WhatsAppVideoHandler(this.messageBuilder, this.platform),
            new WhatsAppDocumentHandler(this.messageBuilder, this.platform),
            new WhatsAppLocationHandler(this.messageBuilder, this.platform),
            new WhatsAppContactHandler(this.messageBuilder, this.platform)
        ];
    }
}