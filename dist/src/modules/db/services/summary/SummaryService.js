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
exports.SummaryService = void 0;
const Summary_1 = require("../../../../modules/db/entities/Summary");
const AppDataSource_1 = require("../../../../modules/db/AppDataSource");
const LoggerFactory_1 = require("../../../../modules/logger/LoggerFactory");
class SummaryService {
    constructor() {
        this.repository = AppDataSource_1.AppDataSource.getRepository(Summary_1.Summary);
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    getSummary(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            const summary = yield this.repository.findOneBy({ userId });
            return (summary === null || summary === void 0 ? void 0 : summary.summary) || null;
        });
    }
    getSummaryData(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            const summary = yield this.repository.findOneBy({ userId });
            return summary || null;
        });
    }
    createSummary(userId, platform, summary, messageCount) {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.repository.save({
                userId,
                platform,
                summary,
                messageCount
            });
            this.logger.debug(`Создано резюме для ${userId}:${platform}`);
        });
    }
    updateSummary(userId, summary, messageCount) {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.repository.upsert({
                userId,
                summary,
                messageCount
            }, ['userId']);
            this.logger.debug(`Резюме обновлено для ${userId}`);
        });
    }
    hasSummary(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            return yield this.repository.existsBy({ userId });
        });
    }
    deleteSummary(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            const where = { userId };
            yield this.repository.delete(where);
            this.logger.info(`Удалены резюме пользователя ${userId}`);
        });
    }
}
exports.SummaryService = SummaryService;
