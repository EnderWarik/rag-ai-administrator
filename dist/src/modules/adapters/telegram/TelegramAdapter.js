"use strict";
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
exports.TelegramAdapter = void 0;
const telegraf_1 = require("telegraf");
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
class TelegramAdapter {
    constructor(token) {
        this.platform = 'telegram';
        this.isRunning = false;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.bot = new telegraf_1.Telegraf(token);
        this.setupHandlers();
    }
    start() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.isRunning) {
                this.logger.info("[start] TelegramAdapter уже запущен");
                return;
            }
            try {
                const promiseBot = this.bot.launch();
                yield new Promise(resolve => setTimeout(resolve, 100));
                this.isRunning = true;
                this.logger.info("[start] TelegramAdapter успешно запущен");
                promiseBot.catch((error) => {
                    this.logger.error("[launch] Ошибка в процессе polling", error);
                    this.isRunning = false;
                });
            }
            catch (error) {
                this.logger.error("[start] Ошибка запуска TelegramAdapter", error);
                throw error;
            }
        });
    }
    stop() {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.isRunning) {
                this.logger.debug("[stop] TelegramAdapter не запущен");
                return;
            }
            this.isRunning = false;
            this.bot.stop('SIGINT');
            this.logger.info("[stop] TelegramAdapter успешно остановлен");
        });
    }
    sendMessage(chatId, content, options) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.isRunning) {
                this.logger.warn("[sendMessage] Невозможно отправить сообщение, адаптер не запущен");
                return;
            }
            try {
                yield this.bot.telegram.sendMessage(chatId, content);
                this.logger.debug(`[sendMessage] Сообщение отправлено в чат ${chatId}`);
            }
            catch (error) {
                this.logger.error(`[sendMessage] Ошибка отправки сообщения в чат ${chatId}`, error);
            }
        });
    }
    setupHandlers() {
        //         this.bot.start(async (ctx) => {
        //             const welcomeMessage = `
        // Привет, я Юлия, как к вам могу обращаться ?`;
        //
        //             await ctx.reply(welcomeMessage);
        //             this.logger.info(`[start] Приветственное сообщение отправлено пользователю ${ctx.from?.id}`);
        //         });
        this.bot.use((ctx, next) => __awaiter(this, void 0, void 0, function* () {
            var _a;
            const adminGroupId = process.env.TELEGRAM_SUPERGROUP_CHAT_ID;
            if (ctx.message && ((_a = ctx.chat) === null || _a === void 0 ? void 0 : _a.id.toString()) === adminGroupId) {
                return; // Не обрабатываем
            }
            yield next();
        }));
        this.bot.catch((error) => {
            this.logger.error("[bot.catch] Ошибка в боте", error);
        });
    }
}
exports.TelegramAdapter = TelegramAdapter;
