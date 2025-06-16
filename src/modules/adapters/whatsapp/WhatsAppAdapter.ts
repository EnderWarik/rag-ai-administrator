import {Client, LocalAuth, Message} from 'whatsapp-web.js';
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage, MessageEnum, PlatformEnum} from "@/modules/adapters/interfaces/IMessage";
import {Logger} from "@/modules/logger/Logger";
import {v4 as uuidv4} from 'uuid';
// @ts-ignore
import * as qrcode from 'qrcode-terminal';
import * as fs from 'fs';
import * as path from 'path';
import {IWhatsAppAdapterConfig} from "@/modules/adapters/whatsapp/interfaces/IWhatsAppAdapterConfig";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {DomainEvents} from "@/modules/events/DomainEvents";
import {AIMessage} from "@langchain/core/messages";
import {MemoryManager} from "@/modules/memory/MemoryManager";


export class WhatsAppAdapter implements IInputMessageAdapter {
    public readonly platform = PlatformEnum.WHATSAPP;
    public logger: Logger;
    private client: Client;
    private config: IWhatsAppAdapterConfig;
    private messageHandler?: (message: IMessage) => Promise<void>;
    private isRunning = false;
    private isReady = false;
    private reconnectAttempts = 0;

    private memoryManager: MemoryManager;

    constructor(config: IWhatsAppAdapterConfig, memoryManager: MemoryManager) {
        this.logger = LoggerFactory.createWithAdminNotifier("WhatsAppAdapter");
        this.config = {
            sessionPath: './whatsapp-session',
            qrCodeInTerminal: true,
            retryAttempts: 3,
            retryDelay: 5000,
            ...config
        };

        this.memoryManager = memoryManager
        this.initializeClient();


        DomainEvents.subscribe("OperatorReply", async ({user, text}) => {
            if (user.platform !== PlatformEnum.WHATSAPP) return
            //todo: выпилить это
            await this.memoryManager.saveMessage(
                user?.id,
                user?.platform,
                new AIMessage(text)
            );
            await this.sendMessage(user.whatsAppId, `${text}`);
        });
    }


    async start(): Promise<void> {
        if (this.isRunning) {
            this.logger.info("[start] WhatsAppAdapter уже запущен");
            return;
        }

        await this.startWithRetry();
    }

    async stop(): Promise<void> {
        if (!this.isRunning) {
            this.logger.debug("[stop] WhatsAppAdapter не запущен");
            return;
        }

        try {
            this.logger.info('Остановка WhatsApp клиента...');
            await this.client.destroy();
            this.isRunning = false;
            this.isReady = false;
            this.logger.info("[stop] WhatsAppAdapter успешно остановлен");

        } catch (error) {
            this.logger.error('Ошибка остановки WhatsApp клиента:', error as Error);
            throw error;
        }
    }

    async sendMessage(userId: string, content: string, options?: any): Promise<void> {
        if (!this.isRunning || !this.isReady) {
            this.logger.warn("[sendMessage] Невозможно отправить сообщение, адаптер не готов");
            return;
        }

        try {
            const chatId = this.formatPhoneNumber(userId);
            const maxLength = 4000;

            if (content.length > maxLength) {
                const parts = this.splitMessage(content, maxLength);

                for (let i = 0; i < parts.length; i++) {
                    const part = parts[i];
                    const prefix = parts.length > 1 ? `📝 Часть ${i + 1}/${parts.length}:\n\n` : '';
                    await this.client.sendMessage(chatId, prefix + part);

                    if (i < parts.length - 1) {
                        await new Promise(resolve => setTimeout(resolve, 1000));
                    }
                }
            } else {
                await this.client.sendMessage(chatId, content);
            }

            this.logger.debug(`[sendMessage] Сообщение отправлено пользователю ${userId}`);
        } catch (error) {
            this.logger.error(`[sendMessage] Ошибка отправки сообщения пользователю ${userId}`, error as Error);
        }
    }

    onMessage(handler: (message: IMessage) => Promise<void>): void {
        this.messageHandler = handler;
    }


    public isClientReady(): boolean {
        return this.isReady;
    }

    public async getClientInfo(): Promise<any> {
        if (!this.isReady) {
            return null;
        }

        try {
            const info = this.client.info;
            return {
                wid: info?.wid,
                pushname: info?.pushname,
                platform: info?.platform
            };
        } catch (error) {
            this.logger.error('Ошибка получения информации о клиенте:', error as Error);
            return null;
        }
    }

    private async startWithRetry(): Promise<void> {
        this.reconnectAttempts = 0;

        while (this.reconnectAttempts < (this.config.retryAttempts || 3)) {
            try {
                this.logger.info(`Попытка запуска WhatsApp клиента... (${this.reconnectAttempts + 1}/${this.config.retryAttempts})`);

                await this.checkInternetConnection();
                await this.client.initialize();

                this.isRunning = true;
                this.reconnectAttempts = 0;
                this.logger.info("[start] WhatsAppAdapter успешно запущен");

                return;

            } catch (error) {
                this.reconnectAttempts++;
                this.logger.error(`Ошибка запуска WhatsApp клиента (попытка ${this.reconnectAttempts}):`, error as Error);

                if (this.reconnectAttempts >= (this.config.retryAttempts || 3)) {
                    this.logger.error('Превышено максимальное количество попыток запуска');
                    throw error;
                }

                this.logger.info(`Ожидание ${this.config.retryDelay}мс перед следующей попыткой...`);
                await new Promise(resolve => setTimeout(resolve, this.config.retryDelay));

                try {
                    await this.client.destroy();
                } catch (destroyError) {
                    // Игнорируем ошибки при уничтожении
                }
                this.initializeClient();
            }
        }
    }

    private async checkInternetConnection(): Promise<void> {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Таймаут проверки интернет соединения'));
            }, 10000);

            require('dns').resolve('google.com', (err: any) => {
                clearTimeout(timeout);
                if (err) {
                    reject(new Error('Нет интернет соединения или проблемы с DNS'));
                } else {
                    resolve();
                }
            });
        });
    }

    private initializeClient(): void {
        const clientOptions: any = {
            authStrategy: new LocalAuth({
                clientId: "whatsapp-bot",
                dataPath: this.config.sessionPath
            }),
            puppeteer: {
                headless: true,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--single-process',
                    '--disable-gpu',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-renderer-backgrounding',
                    '--no-default-browser-check',
                    '--disable-default-apps',
                    '--disable-features=VizDisplayCompositor',
                    '--disable-web-security',
                    '--ignore-certificate-errors',
                    '--ignore-ssl-errors',
                    '--ignore-certificate-errors-spki-list',
                    '--ignore-certificate-errors-ssl'
                ],
                timeout: 60000,
                ...this.config.puppeteerOptions
            }
        };

        this.client = new Client(clientOptions);
        this.setupEventHandlers();
    }

    private setupEventHandlers(): void {
        this.client.on('qr', async (qr: string) => {
            this.logger.info('QR код получен. Отсканируйте его в WhatsApp');

            if (this.config.qrCodeInTerminal) {
                qrcode.generate(qr, {small: true});
            }

            DomainEvents.publish("QRCodeGenerated", qr);

            this.saveQRCode(qr);
        });

        this.client.on('ready', async () => {
            this.logger.info('WhatsApp клиент готов к работе!');
            this.isReady = true;
            this.reconnectAttempts = 0;
        });

        this.client.on('message', async (message: Message) => {
            await this.handleIncomingMessage(message);
        });

        this.client.on('disconnected', async (reason: string) => {
            this.logger.warn(`WhatsApp клиент отключен:${reason}`,);
            this.isReady = false;

            if (this.isRunning && reason !== 'LOGOUT') {
                this.logger.info('Попытка автоматического переподключения...');
                try {
                    await this.startWithRetry();
                } catch (error) {
                    this.logger.error('Не удалось переподключиться:', error as Error);
                }
            }
        });

        this.client.on('auth_failure', async (message: string) => {
            this.logger.error(`Ошибка аутентификации WhatsApp:${message}`);
        });

        this.client.on('authenticated', async () => {
            this.logger.info('WhatsApp успешно аутентифицирован');
        });

        this.client.on('loading_screen', (percent: number, message: string) => {
            this.logger.debug(`Загрузка WhatsApp: ${percent}% - ${message}`);
        });
    }

    private async handleIncomingMessage(message: Message): Promise<void> {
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
            const phoneNumber = contact.number;

            this.logger.debug('Получено сообщение от:', {
                from: phoneNumber,
                name: contact.name || contact.pushname || 'Неизвестно',
                message: message.body,
                type: message.type
            });

            let messageType: MessageEnum = MessageEnum.TEXT;
            let messageText = message.body || '';

            if (message.type === 'image' || message.type === 'document') {
                if (message.hasMedia) {
                    try {
                        const media = await message.downloadMedia();
                        if (media) {
                            messageText += `\n[Медиа файл: ${media.mimetype}, размер: ${media.data.length} байт]`;
                        }
                    } catch (mediaError) {
                        this.logger.error('Ошибка загрузки медиа:', mediaError as Error);
                        messageText += '\n[Ошибка загрузки медиа файла]';
                    }
                }
            } else if (message.type !== 'chat') {
                await message.reply('🤖 Я пока умею обрабатывать только текстовые сообщения, изображения и документы.');
                return;
            }

            const unifiedMessage: IMessage = {
                id: uuidv4(),
                platform: this.platform,
                type: messageType,
                userId: phoneNumber,
                chatId: chat.id._serialized || phoneNumber,
                content: messageText,
                timeSend: new Date(message.timestamp * 1000),
                metadata: {
                    userName: contact.name || contact.pushname || undefined,
                    fullName: contact.name || contact.pushname || undefined,
                    isGroup: chat.isGroup,
                    originalMessageType: message.type,
                    hasMedia: message.hasMedia
                }
            };

            await chat.sendStateTyping();

            if (this.messageHandler) {
                try {
                    await this.messageHandler(unifiedMessage);
                } catch (error) {
                    this.logger.error("Ошибка обработки сообщения в MessageManager:", error as Error);

                    await message.reply('🤖 Извините, произошла ошибка при обработке вашего сообщения. Попробуйте еще раз.');
                }
            }

        } catch (error) {
            this.logger.error('Ошибка обработки входящего сообщения:', error as Error);

            try {
                await message.reply('🤖 Извините, произошла ошибка при обработке вашего сообщения. Попробуйте еще раз.');
            } catch (replyError) {
                this.logger.error('Ошибка отправки сообщения об ошибке:', replyError as Error);
            }
        }
    }

    private splitMessage(text: string, maxLength: number): string[] {
        if (text.length <= maxLength) {
            return [text];
        }

        const parts: string[] = [];
        let currentPart = '';

        const sentences = text.split(/(?<=[.!?])\s+|\n\n/);

        for (const sentence of sentences) {
            if (currentPart.length + sentence.length + 1 <= maxLength) {
                currentPart += (currentPart ? ' ' : '') + sentence;
            } else {
                if (currentPart) {
                    parts.push(currentPart);
                    currentPart = sentence;
                } else {
                    const chunks = this.chunkString(sentence, maxLength);
                    parts.push(...chunks);
                }
            }
        }

        if (currentPart) {
            parts.push(currentPart);
        }

        return parts;
    }

    private chunkString(str: string, length: number): string[] {
        const chunks: string[] = [];
        for (let i = 0; i < str.length; i += length) {
            chunks.push(str.slice(i, i + length));
        }
        return chunks;
    }

    private saveQRCode(qr: string): void {
        try {
            const qrFilePath = path.join(this.config.sessionPath || './whatsapp-session', 'qr-code.txt');
            const qrDir = path.dirname(qrFilePath);

            if (!fs.existsSync(qrDir)) {
                fs.mkdirSync(qrDir, {recursive: true});
            }

            fs.writeFileSync(qrFilePath, qr);
            this.logger.info(`QR код сохранен в: ${qrFilePath}`);
        } catch (error) {
            this.logger.error('Ошибка сохранения QR кода:', error as Error);
        }
    }

    private formatPhoneNumber(phoneNumber: string): string {
        let formatted = phoneNumber.replace(/[^\d+]/g, '');

        if (formatted.startsWith('+')) {
            formatted = formatted.substring(1);
        }

        return formatted + '@c.us';
    }
}