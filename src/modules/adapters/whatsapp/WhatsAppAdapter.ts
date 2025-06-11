import {Client, LocalAuth, Message} from 'whatsapp-web.js';
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage, MessageEnum, PlatformEnum} from "@/modules/adapters/interfaces/IMessage";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {v4 as uuidv4} from 'uuid';
import * as qrcode from 'qrcode-terminal';
import * as fs from 'fs';
import * as path from 'path';
import {TelegramAdminService} from "@/modules/adapters/telegram/TelegramAdminService";


interface WhatsAppAdapterConfig {
    sessionPath?: string;
    qrCodeInTerminal?: boolean;
    allowedNumbers?: string[];
    puppeteerOptions?: any;
    retryAttempts?: number;
    retryDelay?: number;
    telegramAdmin?: TelegramAdminService;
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
    private reconnectAttempts = 0;
    private telegramAdmin?: TelegramAdminService;

    constructor(config: WhatsAppAdapterConfig = {}) {
        this.logger = createLogger("WhatsAppAdapter");
        this.config = {
            sessionPath: './whatsapp-session',
            qrCodeInTerminal: true,
            allowedNumbers: [],
            retryAttempts: 3,
            retryDelay: 5000,
            ...config
        };

        this.allowedNumbers = new Set(this.config.allowedNumbers || []);
        this.telegramAdmin = config.telegramAdmin;

        this.initializeClient();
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

            // Уведомляем админов об остановке
            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    'system',
                    'whatsapp',
                    'shutdown',
                    {message: 'WhatsApp адаптер остановлен', timestamp: new Date()}
                );
            }
        } catch (error) {
            this.logger.error('Ошибка остановки WhatsApp клиента:', error as Error);
            throw error;
        }
    }

    async sendMessage(userId: string, content: string, options?: any): Promise<void> {
        // Проверяем, не должен ли пользователь обрабатываться оператором
        if (this.telegramAdmin?.isUserWaitingForOperator(userId, this.platform)) {
            this.logger.info(`Пользователь ${userId} ожидает оператора, сообщение не отправлено`);
            return;
        }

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

            // Логируем ответ AI в Telegram
            if (this.telegramAdmin) {
                await this.telegramAdmin.logAIResponse(userId, this.platform, content);
            }

            this.logger.debug(`[sendMessage] Сообщение отправлено пользователю ${userId}`);
        } catch (error) {
            this.logger.error(`[sendMessage] Ошибка отправки сообщения пользователю ${userId}`, error as Error);

            // Логируем ошибку в Telegram
            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    userId,
                    this.platform,
                    'error',
                    {error: `Ошибка отправки сообщения: ${error.message}`}
                );
            }
        }
    }

    onMessage(handler: (message: IMessage) => Promise<void>): void {
        this.messageHandler = handler;
    }

    public addAllowedNumber(phoneNumber: string): void {
        this.allowedNumbers.add(phoneNumber);
        this.logger.info(`Номер ${phoneNumber} добавлен в разрешенные`);
    }

    public removeAllowedNumber(phoneNumber: string): void {
        this.allowedNumbers.delete(phoneNumber);
        this.logger.info(`Номер ${phoneNumber} удален из разрешенных`);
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

                // Уведомляем админов о запуске
                if (this.telegramAdmin) {
                    await this.telegramAdmin.logTechnicalInfo(
                        'system',
                        'whatsapp',
                        'startup',
                        {message: 'WhatsApp адаптер успешно запущен', timestamp: new Date()}
                    );
                }

                return;

            } catch (error) {
                this.reconnectAttempts++;
                this.logger.error(`Ошибка запуска WhatsApp клиента (попытка ${this.reconnectAttempts}):`, error as Error);

                // Логируем ошибку в Telegram
                if (this.telegramAdmin) {
                    await this.telegramAdmin.logTechnicalInfo(
                        'system',
                        'whatsapp',
                        'error',
                        {
                            error: error.message,
                            attempt: this.reconnectAttempts,
                            maxAttempts: this.config.retryAttempts
                        }
                    );
                }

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
                console.log('\n=== ОТСКАНИРУЙТЕ QR КОД ===');
                qrcode.generate(qr, {small: true});
                console.log('==============================\n');
            }

            // Отправляем QR код в Telegram админ группу
            if (this.telegramAdmin) {
                await this.telegramAdmin.sendQRCode(qr, 'WhatsApp');
            }

            this.saveQRCode(qr);
        });

        // Клиент готов
        this.client.on('ready', async () => {
            this.logger.info('WhatsApp клиент готов к работе!');
            this.isReady = true;
            this.reconnectAttempts = 0;

            // Уведомляем админов о готовности
            if (this.telegramAdmin) {
                const clientInfo = await this.getClientInfo();
                await this.telegramAdmin.logTechnicalInfo(
                    'system',
                    'whatsapp',
                    'ready',
                    {
                        message: 'WhatsApp клиент готов к работе',
                        clientInfo,
                        timestamp: new Date()
                    }
                );
            }
        });

        // Получение сообщений
        this.client.on('message', async (message: Message) => {
            await this.handleIncomingMessage(message);
        });

        // Отключение с автоматическим переподключением
        this.client.on('disconnected', async (reason: string) => {
            this.logger.warn('WhatsApp клиент отключен:', reason);
            this.isReady = false;

            // Логируем отключение в Telegram
            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    'system',
                    'whatsapp',
                    'disconnected',
                    {reason, timestamp: new Date()}
                );
            }

            // Автоматическое переподключение
            if (this.isRunning && reason !== 'LOGOUT') {
                this.logger.info('Попытка автоматического переподключения...');
                try {
                    await this.startWithRetry();
                } catch (error) {
                    this.logger.error('Не удалось переподключиться:', error as Error);
                }
            }
        });

        // Ошибки аутентификации
        this.client.on('auth_failure', async (message: string) => {
            this.logger.error('Ошибка аутентификации WhatsApp:', message);

            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    'system',
                    'whatsapp',
                    'error',
                    {error: `Ошибка аутентификации: ${message}`}
                );
            }
        });

        // Статус аутентификации
        this.client.on('authenticated', async () => {
            this.logger.info('WhatsApp успешно аутентифицирован');

            if (this.telegramAdmin) {
                await this.telegramAdmin.logTechnicalInfo(
                    'system',
                    'whatsapp',
                    'authenticated',
                    {message: 'Аутентификация прошла успешно', timestamp: new Date()}
                );
            }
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

            // Игнорируем групповые чаты
            const chat = await message.getChat();
            if (chat.isGroup) {
                this.logger.debug('Игнорируем сообщение из группы');
                return;
            }

            // Получаем номер отправителя
            const contact = await message.getContact();
            const phoneNumber = contact.number;

            // Проверяем разрешенные номера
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

            // Обрабатываем только поддерживаемые типы сообщений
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

            // Создаем унифицированное сообщение
            const unifiedMessage: IMessage = {
                id: uuidv4(),
                platform: this.platform,
                type: messageType,
                userId: phoneNumber,
                chatId: chat.id._serialized || phoneNumber,
                content: messageText,
                timestamp: new Date(message.timestamp * 1000),
                metadata: {
                    userName: contact.name || contact.pushname || undefined,
                    fullName: contact.name || contact.pushname || undefined,
                    isGroup: chat.isGroup,
                    originalMessageType: message.type,
                    hasMedia: message.hasMedia
                }
            };

            // Логируем сообщение в Telegram админ группу
            if (this.telegramAdmin) {
                await this.telegramAdmin.logUserMessage(unifiedMessage);

                // Создаем или получаем топик для пользователя
                await this.telegramAdmin.getOrCreateUserTopic(
                    phoneNumber,
                    this.platform,
                    contact.name || contact.pushname
                );
            }

            // Показываем индикатор печати
            await chat.sendStateTyping();

            // Проверяем, должен ли пользователь обрабатываться AI или ожидать оператора
            if (this.telegramAdmin?.isUserWaitingForOperator(phoneNumber, this.platform)) {
                await message.reply('👨‍💼 Ваше сообщение передано оператору. Пожалуйста, ожидайте ответа.');
                return;
            }

            // Отправляем сообщение в MessageManager через зарегистрированный обработчик
            if (this.messageHandler) {
                try {
                    await this.messageHandler(unifiedMessage);
                } catch (error) {
                    this.logger.error("Ошибка обработки сообщения в MessageManager:", error as Error);

                    // Логируем ошибку в Telegram
                    if (this.telegramAdmin) {
                        await this.telegramAdmin.logTechnicalInfo(
                            phoneNumber,
                            this.platform,
                            'error',
                            {error: `Ошибка обработки сообщения: ${error.message}`}
                        );
                    }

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