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
exports.TelegramAdminService = void 0;
const telegraf_1 = require("telegraf");
const QRCode = __importStar(require("qrcode"));
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
const DomainEvents_1 = require("../../modules/events/DomainEvents");
class TelegramAdminService {
    constructor(config, userService) {
        this.config = config;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.bot = new telegraf_1.Telegraf(config.botToken);
        this.userService = userService;
        this.setupBotHandlers();
        this.start();
    }
    start() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.bot.launch();
                this.logger.info('Telegram Admin Service запущен');
            }
            catch (error) {
                this.logger.error('Ошибка запуска Telegram Admin Service:', error);
                throw error;
            }
        });
    }
    stop() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.bot.stop('SIGINT');
                this.logger.info('Telegram Admin Service остановлен');
            }
            catch (error) {
                this.logger.error('Ошибка остановки Telegram Admin Service:', error);
            }
        });
    }
    sendStatistics(stats) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            try {
                const text = `📊 <b>Статистика очереди</b>\n\n` +
                    `👥 Всего consumers: ${stats.totalConsumers}\n` +
                    `✅ Активных: ${stats.activeConsumers}\n` +
                    `📥 Очередь: ${stats.queueSize} сообщений\n` +
                    `🕒 Аптайм: ${Math.floor(stats.uptime / 1000)} сек\n` +
                    `🔼 Последнее масштабирование: ${stats.lastScaleAction || '—'}\n` +
                    `⏱️ Время действия: ${((_a = stats.lastScaleTime) === null || _a === void 0 ? void 0 : _a.toLocaleString('ru-RU')) || '—'}\n`;
                const options = {
                    parse_mode: 'HTML',
                    disable_notification: true,
                };
                if (this.config.telegramStatsTopicId) {
                    options.message_thread_id = this.config.telegramStatsTopicId;
                }
                yield this.bot.telegram.sendMessage(this.config.adminGroupChatId, text, options);
                this.logger.info('Статистика очереди отправлена в админ-группу');
            }
            catch (error) {
                this.logger.error('Ошибка отправки статистики очереди:', error);
            }
        });
    }
    sendQRCode(qrCodeText, platform) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const qrImageBuffer = yield this.generateQRCodeImage(qrCodeText);
                const caption = `🔗 <b>QR Код для ${platform}</b>\n\n` +
                    `📱 Отсканируйте этот код в приложении ${platform}\n` +
                    `⏰ Время: ${new Date().toLocaleString('ru-RU')}\n\n` +
                    `💡 <i>Код обновляется каждые 60 секунд</i>`;
                const options = {
                    parse_mode: 'HTML',
                    caption: caption
                };
                if (this.config.qrCodeTopicId) {
                    options.message_thread_id = this.config.qrCodeTopicId;
                }
                yield this.bot.telegram.sendPhoto(this.config.adminGroupChatId, { source: qrImageBuffer }, options);
                this.logger.info(`QR код для ${platform} отправлен в админ группу как изображение`);
            }
            catch (error) {
                this.logger.error('Ошибка отправки QR кода:', error);
            }
        });
    }
    createTopicName(user) {
        const namePart = user.telegramUsername
            ? `@${user.telegramUsername}`
            : user.phoneNumber
                ? user.phoneNumber
                : user.id;
        const platformPart = user.platform;
        return `${namePart} | ${platformPart}`;
    }
    createUserTopic(user) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const topicName = this.createTopicName(user);
                const forumTopic = yield this.bot.telegram.createForumTopic(this.config.adminGroupChatId, topicName);
                this.logger.info(`Создан топик для пользователя ${user.id} (${user.platform}): ${topicName}`);
                return forumTopic.message_thread_id;
            }
            catch (error) {
                this.logger.error(`Ошибка создания топика для пользователя ${user.id}-${user.platform}`, error);
                throw error;
            }
        });
    }
    checkTopicExists(topicId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const chat = yield this.bot.telegram.getChat(topicId);
                return !!chat;
            }
            catch (error) {
                return false;
            }
        });
    }
    sendWelcomeMessage(user) {
        return __awaiter(this, void 0, void 0, function* () {
            const message = this.createUserInfoView(user, true, false);
            const keyboard = {
                inline_keyboard: this.buildModeKeyboard(false, user)
            };
            const sent = yield this.bot.telegram.sendMessage(this.config.adminGroupChatId, message, {
                parse_mode: 'HTML',
                message_thread_id: user.adminTelegramTopicId,
                reply_markup: keyboard
            });
            yield this.bot.telegram.pinChatMessage(this.config.adminGroupChatId, sent.message_id, {
                // @ts-ignore
                message_thread_id: user.adminTelegramTopicId,
                disable_notification: true,
            });
            return sent.message_id;
        });
    }
    logUserMessage(user, message) {
        return __awaiter(this, void 0, void 0, function* () {
            const messageView = this.createUserInfoView(user, false, false, message.content);
            yield this.sendMessageToTopic(user.adminTelegramTopicId, messageView, 'Ошибка логирования сообщения пользователя:');
        });
    }
    logAIResponse(user, response) {
        return __awaiter(this, void 0, void 0, function* () {
            const messageView = this.createUserInfoView(user, false, true, response);
            yield this.sendMessageToTopic(user.adminTelegramTopicId, messageView, 'Ошибка логирования ответа AI:');
        });
    }
    sendMessageToTopic(topicId, messageText, errorContext) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.bot.telegram.sendMessage(this.config.adminGroupChatId, messageText, {
                    parse_mode: 'HTML',
                    message_thread_id: topicId
                });
            }
            catch (error) {
                this.logger.error(errorContext, error);
            }
        });
    }
    logError(errorData) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            try {
                const message = this.formatErrorMessage(errorData);
                const options = {
                    parse_mode: 'HTML',
                    disable_web_page_preview: true
                };
                if (this.config.errorTopicId) {
                    options.message_thread_id = this.config.errorTopicId;
                }
                yield this.bot.telegram.sendMessage(this.config.adminGroupChatId, message, options);
                this.logger.debug('Ошибка отправлена в Telegram', {
                    service: errorData.service,
                    errorType: (_a = errorData.error) === null || _a === void 0 ? void 0 : _a.name
                });
            }
            catch (telegramError) {
                console.error('Не удалось отправить ошибку в Telegram:', telegramError);
            }
        });
    }
    createUserInfoView(user, isNew = false, isAi = false, message) {
        const lines = [];
        if (isNew) {
            lines.push(`👋 <b>$Новый пользователь</b>`, '');
            lines.push(`👤 <b>ID:</b> ${user.id}`, `📱 <b>Платформа:</b> ${user.platform}`, `📞 <b>Телефон:</b> ${user.phoneNumber}`, '');
            lines.push(`ッ <b>Никнейм:</b> @${user.telegramUsername}`, '');
            lines.push(`🤖 <b>Режим:</b> ${user.isOperatorHandle ? 'Operator' : 'AI'}`, `📅 <b>Создан:</b> ${user.createdAt.toLocaleString('ru-RU')}`, '');
        }
        if (isAi && message) {
            lines.push(`🧠 Ассистент:\n` +
                `${this.escapeHtml(message)}`);
        }
        if (!isAi && message) {
            lines.push(`🤩 <b>Сообщение пользователя:</b>`, this.escapeHtml(message), '');
        }
        return lines.join('\n');
    }
    generateQRCodeImage(qrCodeText) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            try {
                const qrOptions = {
                    width: ((_a = this.config.qrCodeSettings) === null || _a === void 0 ? void 0 : _a.width) || 512,
                    margin: ((_b = this.config.qrCodeSettings) === null || _b === void 0 ? void 0 : _b.margin) || 2,
                    color: ((_c = this.config.qrCodeSettings) === null || _c === void 0 ? void 0 : _c.color) || {
                        dark: '#000000',
                        light: '#FFFFFF'
                    },
                    errorCorrectionLevel: 'M',
                    type: 'png'
                };
                // Создаем QR код как PNG buffer
                const qrImageBuffer = yield QRCode.toBuffer(qrCodeText, qrOptions);
                this.logger.debug('QR код создан как изображение', {
                    size: qrImageBuffer.length,
                    width: qrOptions.width
                });
                return qrImageBuffer;
            }
            catch (error) {
                this.logger.error('Ошибка создания QR кода как изображения:', error);
                throw error;
            }
        });
    }
    setupBotHandlers() {
        this.bot.on('callback_query', (ctx) => __awaiter(this, void 0, void 0, function* () {
            try {
                // @ts-ignore
                const data = ctx.callbackQuery.data;
                if (!data)
                    return;
                const [action, mode, id] = data.split(":");
                const isOperatorHandle = mode === "operator";
                yield this.userService.updateUser(id, { isOperatorHandle: isOperatorHandle });
                const user = yield this.userService.findUser({ id: id });
                const msgId = user === null || user === void 0 ? void 0 : user.adminTelegramWelcomeMessageId;
                if (!user)
                    throw new Error(`Пользователя с id ${id} не существует`);
                const keyboard = this.buildModeKeyboard(isOperatorHandle, user);
                yield this.bot.telegram.editMessageReplyMarkup(this.config.adminGroupChatId, msgId, undefined, { inline_keyboard: keyboard });
                yield this.bot.telegram.sendMessage(this.config.adminGroupChatId, `✅ Режим переключён на ${isOperatorHandle ? '«операторский»' : '«пользовательский»'}!`, { message_thread_id: user === null || user === void 0 ? void 0 : user.adminTelegramTopicId });
                yield ctx.answerCbQuery();
            }
            catch (error) {
                this.logger.error('Ошибка обработки callback:', error);
                yield ctx.answerCbQuery('Произошла ошибка');
            }
        }));
        this.bot.on("message", (msg) => __awaiter(this, void 0, void 0, function* () {
            const threadId = msg.message.message_thread_id;
            if (!threadId || msg.from.is_bot)
                return;
            const user = yield this.userService.findUser({
                adminTelegramTopicId: threadId,
            });
            if (!user)
                return;
            DomainEvents_1.DomainEvents.publish("OperatorReply", {
                user: user,
                text: msg.text || ""
            });
        }));
        DomainEvents_1.DomainEvents.subscribe("ConnectOperator", (userId) => __awaiter(this, void 0, void 0, function* () {
            //todo: выпилить юзер сервайс
            const user = yield this.userService.findUser({ id: userId });
            const threadId = this.config.operatorNotificationHelpUserTopicId;
            if (user) {
                yield this.userService.setOperatorHandle(userId, true);
                const msgId = user === null || user === void 0 ? void 0 : user.adminTelegramWelcomeMessageId;
                const keyboard = this.buildModeKeyboard(true, user);
                yield this.bot.telegram.editMessageReplyMarkup(this.config.adminGroupChatId, msgId, undefined, { inline_keyboard: keyboard });
                const options = {};
                if (this.config.qrCodeTopicId) {
                    options.message_thread_id = this.config.qrCodeTopicId;
                }
                const chatIdShort = this.config.adminGroupChatId.toString().replace(/^-100/, '');
                const topicUrl = `https://t.me/c/${chatIdShort}/${user === null || user === void 0 ? void 0 : user.adminTelegramTopicId}`;
                yield this.bot.telegram.sendMessage(this.config.adminGroupChatId, `Нужна помощь пользователю <a href="${topicUrl}">открыть тему</a>`, {
                    message_thread_id: threadId,
                    parse_mode: 'HTML',
                });
            }
            else {
                yield this.bot.telegram.sendMessage(this.config.adminGroupChatId, `Пользователя с id ${userId} не существует`, {
                    message_thread_id: threadId,
                    parse_mode: 'HTML',
                });
            }
        }));
    }
    buildModeKeyboard(isOperatorHandle, user) {
        return [[
                {
                    text: `${isOperatorHandle ? "✅ " : ""}👨‍💼 Оператор`,
                    callback_data: `mode:operator:${user.id}`
                },
                {
                    text: `${!isOperatorHandle ? "✅ " : ""}🤖 Бот`,
                    callback_data: `mode:ai:${user.id}`
                }
            ]];
    }
    escapeHtml(text) {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    formatErrorMessage(errorData) {
        const timeSend = new Date().toLocaleString('ru-RU');
        const environment = process.env.NODE_ENV || 'unknown';
        let message = `🚨 <b>СИСТЕМНАЯ ОШИБКА</b>\n\n`;
        message += `⏰ <b>Время:</b> ${timeSend}\n`;
        message += `🌐 <b>Окружение:</b> ${environment}\n`;
        if (errorData.service) {
            message += `🔧 <b>Сервис:</b> ${errorData.service}\n`;
        }
        if (errorData.userId && errorData.platform) {
            message += `👤 <b>Пользователь:</b> ${errorData.userId} (${errorData.platform})\n`;
        }
        message += `\n📝 <b>Сообщение:</b>\n${this.escapeHtml(errorData.message)}\n`;
        if (errorData.error) {
            message += `\n❌ <b>Тип:</b> ${this.escapeHtml(errorData.error.name)}\n`;
            message += `💬 <b>Описание:</b> ${this.escapeHtml(errorData.error.message)}\n`;
            // Stack trace (ограничиваем)
            if (errorData.error.stack) {
                const stackLines = errorData.error.stack.split('\n').slice(0, 8);
                const stackTrace = stackLines.join('\n');
                message += `\n📋 <b>Stack Trace:</b>\n<pre>${this.escapeHtml(stackTrace)}</pre>\n`;
            }
        }
        if (errorData.context && Object.keys(errorData.context).length > 0) {
            const filteredContext = errorData.context;
            const contextJson = JSON.stringify(filteredContext, null, 2);
            message += `\n🔍 <b>Контекст:</b>\n<pre>${this.escapeHtml(contextJson)}</pre>\n`;
        }
        message += `\n💻 <b>Система:</b>\n`;
        message += `- Node.js: ${process.version}\n`;
        message += `- Platform: ${process.platform}\n`;
        message += `- Memory: ${Math.round(process.memoryUsage().rss / 1024 / 1024)}MB\n`;
        message += `- Uptime: ${Math.round(process.uptime())}s\n`;
        if (message.length > 4000) {
            message = message.substring(0, 3900) + '\n\n... <i>(сообщение обрезано)</i>';
        }
        return message;
    }
}
exports.TelegramAdminService = TelegramAdminService;
