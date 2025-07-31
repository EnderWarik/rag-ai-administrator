"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppAdapter = void 0;
const whatsapp_web_js_1 = require("whatsapp-web.js");
// @ts-ignore
const qrcode = __importStar(require("qrcode-terminal"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
const DomainEvents_1 = require("../../../modules/events/DomainEvents");
const IMessage_1 = require("../../../modules/message/interfaces/IMessage");
class WhatsAppAdapter {
    constructor(config, whatsappMessageHandler) {
        this.platform = IMessage_1.PlatformEnum.WHATSAPP;
        this.isRunning = false;
        this.isReady = false;
        this.reconnectAttempts = 0;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.config = Object.assign({ sessionPath: './whatsapp-session', qrCodeInTerminal: true, retryAttempts: 3, retryDelay: 5000 }, config);
        this.whatsappMessageHandler = whatsappMessageHandler;
        this.initializeClient();
    }
    start() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.isRunning) {
                this.logger.info("[start] WhatsAppAdapter уже запущен");
                return;
            }
            yield this.startWithRetry();
        });
    }
    stop() {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.isRunning) {
                this.logger.debug("[stop] WhatsAppAdapter не запущен");
                return;
            }
            try {
                this.logger.info('Остановка WhatsApp клиента...');
                yield this.client.destroy();
                this.isRunning = false;
                this.isReady = false;
                this.logger.info("[stop] WhatsAppAdapter успешно остановлен");
            }
            catch (error) {
                this.logger.error('Ошибка остановки WhatsApp клиента:', error);
                throw error;
            }
        });
    }
    sendMessage(chatId, content, options) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.isRunning || !this.isReady) {
                this.logger.warn("[sendMessage] Невозможно отправить сообщение, адаптер не готов");
                return;
            }
            try {
                const chat_id = this.formatPhoneNumber(chatId);
                const maxLength = 4000;
                if (content.length > maxLength) {
                    const parts = this.splitMessage(content, maxLength);
                    for (let i = 0; i < parts.length; i++) {
                        const part = parts[i];
                        const prefix = parts.length > 1 ? `📝 Часть ${i + 1}/${parts.length}:\n\n` : '';
                        yield this.client.sendMessage(chat_id, prefix + part);
                        if (i < parts.length - 1) {
                            yield new Promise(resolve => setTimeout(resolve, 1000));
                        }
                    }
                }
                else {
                    yield this.client.sendMessage(chat_id, content);
                }
                this.logger.debug(`[sendMessage] Сообщение отправлено пользователю ${chatId}`);
            }
            catch (error) {
                this.logger.error(`[sendMessage] Ошибка отправки сообщения пользователю ${chatId}`, error);
            }
        });
    }
    isClientReady() {
        return this.isReady;
    }
    startWithRetry() {
        return __awaiter(this, void 0, void 0, function* () {
            this.reconnectAttempts = 0;
            while (this.reconnectAttempts < (this.config.retryAttempts || 3)) {
                try {
                    this.logger.info(`Попытка запуска WhatsApp клиента... (${this.reconnectAttempts + 1}/${this.config.retryAttempts})`);
                    // await this.checkInternetConnection();
                    yield this.client.initialize();
                    this.isRunning = true;
                    this.reconnectAttempts = 0;
                    this.logger.info("[start] WhatsAppAdapter успешно запущен");
                    return;
                }
                catch (error) {
                    this.reconnectAttempts++;
                    this.logger.error(`Ошибка запуска WhatsApp клиента (попытка ${this.reconnectAttempts}):`, error);
                    if (this.reconnectAttempts >= (this.config.retryAttempts || 3)) {
                        this.logger.error('Превышено максимальное количество попыток запуска');
                        throw error;
                    }
                    this.logger.info(`Ожидание ${this.config.retryDelay}мс перед следующей попыткой...`);
                    yield new Promise(resolve => setTimeout(resolve, this.config.retryDelay));
                    try {
                        yield this.client.destroy();
                    }
                    catch (destroyError) {
                        // Игнорируем ошибки при уничтожении
                    }
                    this.initializeClient();
                }
            }
        });
    }
    checkInternetConnection() {
        return __awaiter(this, void 0, void 0, function* () {
            return new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    reject(new Error('Таймаут проверки интернет соединения'));
                }, 10000);
                require('dns').resolve('google.com', (err) => {
                    clearTimeout(timeout);
                    if (err) {
                        reject(new Error('Нет интернет соединения или проблемы с DNS'));
                    }
                    else {
                        resolve();
                    }
                });
            });
        });
    }
    initializeClient() {
        const clientOptions = {
            authStrategy: new whatsapp_web_js_1.LocalAuth({
                clientId: "whatsapp-bot",
                dataPath: this.config.sessionPath
            }),
            puppeteer: Object.assign({ headless: true, args: [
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
                ], timeout: 60000 }, this.config.puppeteerOptions)
        };
        this.client = new whatsapp_web_js_1.Client(clientOptions);
        this.setupEventHandlers();
    }
    setupEventHandlers() {
        this.client.on('qr', (qr) => __awaiter(this, void 0, void 0, function* () {
            this.logger.info('QR код получен. Отсканируйте его в WhatsApp');
            if (this.config.qrCodeInTerminal) {
                qrcode.generate(qr, { small: true });
            }
            DomainEvents_1.DomainEvents.publish("QRCodeGenerated", qr);
            this.saveQRCode(qr);
        }));
        this.client.on('ready', () => __awaiter(this, void 0, void 0, function* () {
            this.logger.info('WhatsApp клиент готов к работе!');
            this.isReady = true;
            this.reconnectAttempts = 0;
        }));
        this.client.on('message', (message) => __awaiter(this, void 0, void 0, function* () {
            yield this.whatsappMessageHandler.processMessage(message);
        }));
        this.client.on('disconnected', (reason) => __awaiter(this, void 0, void 0, function* () {
            this.logger.warn(`WhatsApp клиент отключен:${reason}`);
            this.isReady = false;
            if (this.isRunning && reason !== 'LOGOUT') {
                this.logger.info('Попытка автоматического переподключения...');
                try {
                    yield this.startWithRetry();
                }
                catch (error) {
                    this.logger.error('Не удалось переподключиться:', error);
                }
            }
        }));
        this.client.on('auth_failure', (message) => __awaiter(this, void 0, void 0, function* () {
            this.logger.error(`Ошибка аутентификации WhatsApp:${message}`);
        }));
        this.client.on('authenticated', () => __awaiter(this, void 0, void 0, function* () {
            this.logger.info('WhatsApp успешно аутентифицирован');
        }));
        this.client.on('loading_screen', (percent, message) => {
            this.logger.debug(`Загрузка WhatsApp: ${percent}% - ${message}`);
        });
    }
    splitMessage(text, maxLength) {
        if (text.length <= maxLength) {
            return [text];
        }
        const parts = [];
        let currentPart = '';
        const sentences = text.split(/(?<=[.!?])\s+|\n\n/);
        for (const sentence of sentences) {
            if (currentPart.length + sentence.length + 1 <= maxLength) {
                currentPart += (currentPart ? ' ' : '') + sentence;
            }
            else {
                if (currentPart) {
                    parts.push(currentPart);
                    currentPart = sentence;
                }
                else {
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
    chunkString(str, length) {
        const chunks = [];
        for (let i = 0; i < str.length; i += length) {
            chunks.push(str.slice(i, i + length));
        }
        return chunks;
    }
    saveQRCode(qr) {
        try {
            const qrFilePath = path.join(this.config.sessionPath || './whatsapp-session', 'qr-code.txt');
            const qrDir = path.dirname(qrFilePath);
            if (!fs.existsSync(qrDir)) {
                fs.mkdirSync(qrDir, { recursive: true });
            }
            fs.writeFileSync(qrFilePath, qr);
            this.logger.info(`QR код сохранен в: ${qrFilePath}`);
        }
        catch (error) {
            this.logger.error('Ошибка сохранения QR кода:', error);
        }
    }
    formatPhoneNumber(phoneNumber) {
        let formatted = phoneNumber.replace(/[^\d+]/g, '');
        if (formatted.startsWith('+')) {
            formatted = formatted.substring(1);
        }
        return formatted + '@c.us';
    }
}
exports.WhatsAppAdapter = WhatsAppAdapter;
