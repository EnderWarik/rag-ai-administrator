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
exports.AdapterManager = void 0;
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class AdapterManager {
    constructor() {
        this.adapters = new Map();
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    registerAdapter(platform, adapter) {
        this.adapters.set(platform, adapter);
        this.logger.info(`Адаптер зарегистрирован: ${platform}`);
    }
    unregisterAdapter(platform) {
        this.adapters.delete(platform);
        this.logger.info(`Адаптер удален: ${platform}`);
    }
    sendMessage(platform, chatId, content) {
        return __awaiter(this, void 0, void 0, function* () {
            const adapter = this.adapters.get(platform);
            if (!adapter) {
                this.logger.error(`Адаптер для платформы ${platform} не найден`);
                throw new Error(`Адаптер для платформы ${platform} не найден`);
            }
            try {
                yield adapter.sendMessage(chatId, content);
                this.logger.debug(`Сообщение отправлено через ${platform}`, {
                    chatId,
                    contentLength: content.length
                });
            }
            catch (error) {
                this.logger.error(`Ошибка отправки сообщения через ${platform}`, error, {
                    chatId,
                    contentLength: content.length
                });
                throw error;
            }
        });
    }
    hasAdapter(platform) {
        return this.adapters.has(platform);
    }
    getAvailablePlatforms() {
        return Array.from(this.adapters.keys());
    }
}
exports.AdapterManager = AdapterManager;
