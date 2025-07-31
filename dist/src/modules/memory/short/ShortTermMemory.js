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
exports.ShortTermMemory = void 0;
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
class ShortTermMemory {
    constructor(conversationRepo, summaryRepo) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.conversationService = conversationRepo;
        this.summaryRepo = summaryRepo;
    }
    saveConversation(params) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.conversationService.saveMessages(params.userId, params.messages);
            }
            catch (error) {
                this.logger.error('Ошибка в ShortTermMemory.saveConversation', error);
                throw error;
            }
        });
    }
    getConversation(params) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                return yield this.conversationService.getMessages(params.userId, params.limit);
            }
            catch (error) {
                this.logger.error('Ошибка в ShortTermMemory.getConversation', error);
                return [];
            }
        });
    }
    getSummary(params) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                return yield this.summaryRepo.getSummary(params.userId);
            }
            catch (error) {
                this.logger.error('Ошибка в ShortTermMemory.getSummary', error);
                return null;
            }
        });
    }
    /**
     * Обновить резюме (простое)
     */
    updateSummary(params) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const messageCount = yield this.conversationService.getMessageCount(params.userId);
                yield this.summaryRepo.updateSummary(params.userId, params.summary, messageCount);
            }
            catch (error) {
                this.logger.error('Ошибка в ShortTermMemory.updateSummary', error);
                throw error;
            }
        });
    }
    clearOldMessages(params) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.conversationService.clearOldMessages(params.userId, params.keepLast);
            }
            catch (error) {
                this.logger.error('Ошибка в ShortTermMemory.clearOldMessages', error);
                throw error;
            }
        });
    }
}
exports.ShortTermMemory = ShortTermMemory;
