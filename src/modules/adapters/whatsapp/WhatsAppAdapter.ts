import {Client, LocalAuth, Message} from 'whatsapp-web.js';
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage, MessageEnum, PlatformEnum} from "@/modules/adapters/interfaces/IMessage";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {v4 as uuidv4} from 'uuid';
import * as qrcode from 'qrcode-terminal';
import * as fs from 'fs';
import * as path from 'path';

interface WhatsAppAdapterConfig {
    sessionPath?: string;
    qrCodeInTerminal?: boolean;
    allowedNumbers?: string[]; // Разрешенные номера для работы с ботом
    puppeteerOptions?: any;
}

export class WhatsAppAdapter implements IInputMessageAdapter {
    public readonly platform = PlatformEnum.WHATSAPP;
    public logger: Logger;

    private client: Client;
    private config: WhatsAppAdapterConfig;
    private messageHandler?: (message: IMessage) => Promise<void>;
    private isRunning = false;
    private isReady = false;
    private allowedNumbers: Set<string>;

    constructor(config: WhatsAppAdapterConfig = {}) {
        this.logger = createLogger("WhatsAppAdapter");
        this.config = {
            sessionPath: './whatsapp-session',
            qrCodeInTerminal: true,
            allowedNumbers: [],
            ...config
        };

        // Конвертируем разрешенные номера в Set для быстрого поиска
        this.allowedNumbers = new Set(this.config.allowedNumbers || []);

        this.initializeClient();
    }

    async start(): Promise<void> {
        if (this.isRunning) {
            this.logger.info("[start] WhatsAppAdapter уже запущен");
            return;
        }

        try {
            this.logger.info('Запуск WhatsApp клиента...');
            await this.client.initialize();
            this.isRunning = true;
            this.logger.info("[start] WhatsAppAdapter успешно запущен");
        } catch (error) {
            this.logger.error('Ошибка запуска WhatsApp клиента:', error as Error);
            throw error;
        }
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
            // Форматируем номер для WhatsApp
            const chatId = this.formatPhoneNumber(userId);

            // WhatsApp имеет ограничение на длину сообщения
            const maxLength = 4000;

            if (content.length > maxLength) {
                // Разбиваем длинное сообщение на части
                const parts = this.splitMessage(content, maxLength);

                for (let i = 0; i < parts.length; i++) {
                    const part = parts[i];
                    const prefix = parts.length > 1 ? `📝 Часть ${i + 1}/${parts.length}:\n\n` : '';
                    await this.client.sendMessage(chatId, prefix + part);

                    // Небольшая задержка между сообщениями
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

    /**
     * Добавляет номер в список разрешенных
     */
    public addAllowedNumber(phoneNumber: string): void {
        this.allowedNumbers.add(phoneNumber);
        this.logger.info(`Номер ${phoneNumber} добавлен в разрешенные`);
    }

    /**
     * Удаляет номер из списка разрешенных
     */
    public removeAllowedNumber(phoneNumber: string): void {
        this.allowedNumbers.delete(phoneNumber);
        this.logger.info(`Номер ${phoneNumber} удален из разрешенных`);
    }

    /**
     * Проверяет статус клиента
     */
    public isClientReady(): boolean {
        return this.isReady;
    }

    /**
     * Получает информацию о клиенте
     */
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
                    '--disable-gpu'
                ],
                ...this.config.puppeteerOptions
            }
        };

        this.client = new Client(clientOptions);
        this.setupEventHandlers();
    }

    private setupEventHandlers(): void {
        // QR код для авторизации
        this.client.on('qr', (qr: string) => {
            this.logger.info('QR код получен. Отсканируйте его в WhatsApp');

            if (this.config.qrCodeInTerminal) {
                console.log('\n=== ОТСКАНИРУЙТЕ QR КОД ===');
                qrcode.generate(qr, {small: true});
                console.log('==============================\n');
            }

            // Сохраняем QR код в файл
            this.saveQRCode(qr);
        });

        // Клиент готов
        this.client.on('ready', () => {
            this.logger.info('WhatsApp клиент готов к работе!');
            this.isReady = true;
        });

        // Получение сообщений
        this.client.on('message', async (message: Message) => {
            await this.handleIncomingMessage(message);
        });

        // Отключение
        this.client.on('disconnected', (reason: string) => {
            this.logger.warn('WhatsApp клиент отключен:', reason);
            this.isReady = false;
        });

        // Ошибки аутентификации
        this.client.on('auth_failure', (message: string) => {
            this.logger.error('Ошибка аутентификации WhatsApp:', message);
        });

        // Статус аутентификации
        this.client.on('authenticated', () => {
            this.logger.info('WhatsApp успешно аутентифицирован');
        });

        // Статус загрузки
        this.client.on('loading_screen', (percent: number, message: string) => {
            this.logger.debug(`Загрузка WhatsApp: ${percent}% - ${message}`);
        });
    }

    private async handleIncomingMessage(message: Message): Promise<void> {
        try {
            // Игнорируем собственные сообщения
            if (message.fromMe) {
                return;
            }


            const chat = await message.getChat();
            if (chat.isGroup) {
                this.logger.debug('Игнорируем сообщение из группы');
                return;
            }

            // Получаем номер отправителя
            const contact = await message.getContact();
            const phoneNumber = contact.number;

            // Проверяем разрешенные номера, если они заданы
            if (this.allowedNumbers.size > 0 && !this.allowedNumbers.has(phoneNumber)) {
                this.logger.debug(`Номер ${phoneNumber} не в списке разрешенных`);
                await message.reply('🤖 Извините, бот доступен только для авторизованных пользователей.');
                return;
            }

            this.logger.info('Получено сообщение от:', {
                from: phoneNumber,
                name: contact.name || contact.pushname || 'Неизвестно',
                message: message.body,
                type: message.type
            });

            // Обрабатываем только текстовые сообщения и медиа
            let messageType: MessageEnum = MessageEnum.TEXT;
            let messageText = message.body || '';

            if (message.type === 'image' || message.type === 'document') {
                // Для медиа сообщений добавляем информацию о файле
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
                // Для неподдерживаемых типов сообщений
                await message.reply('🤖 Я пока умею обрабатывать только текстовые сообщения, изображения и документы.');
                return;
            }

            // Создаем унифицированное сообщение
            const unifiedMessage: IMessage = {
                id: uuidv4(),
                platform: this.platform,
                type: messageType,
                userId: phoneNumber,
                chatId: chat.id._serialized || phoneNumber,
                content: messageText,
                timestamp: new Date(message.timestamp * 1000), // WhatsApp timestamp в секундах
                metadata: {
                    userName: contact.name || contact.pushname || undefined,
                    fullName: contact.name || contact.pushname || undefined,
                    isGroup: chat.isGroup,
                    originalMessageType: message.type,
                    hasMedia: message.hasMedia
                }
            };

            // Показываем индикатор печати
            await chat.sendStateTyping();

            // Отправляем сообщение в MessageManager через зарегистрированный обработчик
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

        // Разбиваем по предложениям или абзацам
        const sentences = text.split(/(?<=[.!?])\s+|\n\n/);

        for (const sentence of sentences) {
            if (currentPart.length + sentence.length + 1 <= maxLength) {
                currentPart += (currentPart ? ' ' : '') + sentence;
            } else {
                if (currentPart) {
                    parts.push(currentPart);
                    currentPart = sentence;
                } else {
                    // Если одно предложение слишком длинное, режем по символам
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

    /**
     * Форматирует номер телефона для WhatsApp API
     */
    private formatPhoneNumber(phoneNumber: string): string {
        // Удаляем все символы кроме цифр и +
        let formatted = phoneNumber.replace(/[^\d+]/g, '');

        // Удаляем + в начале если есть
        if (formatted.startsWith('+')) {
            formatted = formatted.substring(1);
        }

        // Добавляем @c.us для WhatsApp
        return formatted + '@c.us';
    }
}