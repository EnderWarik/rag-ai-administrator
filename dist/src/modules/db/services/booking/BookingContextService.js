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
exports.BookingContextService = void 0;
const BookingContext_1 = require("../../../../modules/db/entities/BookingContext");
const LoggerFactory_1 = require("../../../../modules/logger/LoggerFactory");
const AppDataSource_1 = require("../../../../modules/db/AppDataSource");
class BookingContextService {
    constructor() {
        this.contextRepo = AppDataSource_1.AppDataSource.getRepository(BookingContext_1.BookingContext);
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    getContext(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            return yield this.contextRepo.findOne({ where: { userId } });
        });
    }
    updateContext(userId, updates) {
        return __awaiter(this, void 0, void 0, function* () {
            const existing = yield this.getContext(userId);
            if (existing) {
                Object.assign(existing, updates);
                return yield this.contextRepo.save(existing);
            }
            else {
                return yield this.contextRepo.save(Object.assign({ userId }, updates));
            }
        });
    }
    addServiceToContext(userId, serviceId, stage) {
        return __awaiter(this, void 0, void 0, function* () {
            const existing = yield this.getContext(userId);
            if (existing) {
                const currentServices = existing.serviceId || [];
                // Добавляем услугу только если её ещё нет в списке
                if (!currentServices.includes(serviceId)) {
                    existing.serviceId = [...currentServices, serviceId];
                }
                // Обновляем stage если передан
                if (stage) {
                    existing.stage = stage;
                }
                return yield this.contextRepo.save(existing);
            }
            else {
                return yield this.contextRepo.save({
                    userId,
                    serviceId: [serviceId],
                    stage: stage || 'selecting_service'
                });
            }
        });
    }
    clearContext(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.contextRepo.delete({ userId });
            this.logger.debug(`Контекст очищен для пользователя ${userId}`);
        });
    }
    setStage(userId, stage) {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.updateContext(userId, { stage });
        });
    }
    // async getAllActiveContexts(): Promise<BookingContext[]> {
    //     return await this.contextRepo.find({
    //         where: {
    //             stage: ['selecting_service', 'selecting_staff', 'selecting_time_slot', 'collecting_contacts']
    //         }
    //     });
    // }
    cleanupStaleContexts() {
        return __awaiter(this, arguments, void 0, function* (olderThanHours = 24) {
            const cutoffDate = new Date();
            cutoffDate.setHours(cutoffDate.getHours() - olderThanHours);
            const result = yield this.contextRepo
                .createQueryBuilder()
                .delete()
                .where('updated_at < :cutoffDate', { cutoffDate })
                .execute();
            this.logger.info(`Очищено ${result.affected} устаревших контекстов`);
            return result.affected || 0;
        });
    }
}
exports.BookingContextService = BookingContextService;
