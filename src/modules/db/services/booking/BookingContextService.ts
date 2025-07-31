import {Repository} from 'typeorm';
import {Logger} from "@/modules/logger/Logger";
import {BookingContext} from "@/modules/db/entities/BookingContext";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {AppDataSource} from "@/modules/db/AppDataSource";
import {Summary} from "@/modules/db/entities/Summary";

export class BookingContextService {
    private logger: Logger;
    private contextRepo: Repository<BookingContext>
    constructor() {
        this.contextRepo = AppDataSource.getRepository(BookingContext);
        this.logger = LoggerFactory.create(this.constructor.name);
    }

    async getContext(userId: string): Promise<BookingContext | null> {
        return await this.contextRepo.findOne({where: {userId}});
    }

    async updateContext(userId: string, updates: Partial<BookingContext>): Promise<BookingContext> {
        const existing = await this.getContext(userId);

        if (existing) {
            Object.assign(existing, updates);
            return await this.contextRepo.save(existing);
        } else {
            return await this.contextRepo.save({
                userId,
                ...updates
            } as BookingContext);
        }
    }

    async addServiceToContext(userId: string, serviceId: number, stage?: string): Promise<BookingContext> {
        const existing = await this.getContext(userId);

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

            return await this.contextRepo.save(existing);
        } else {
            return await this.contextRepo.save({
                userId,
                serviceId: [serviceId],
                stage: stage || 'selecting_service'
            } as BookingContext);
        }
    }

    async clearContext(userId: string): Promise<void> {
        await this.contextRepo.delete({userId});
        this.logger.debug(`Контекст очищен для пользователя ${userId}`);
    }

    async setStage(userId: string, stage: string): Promise<void> {
        await this.updateContext(userId, {stage});
    }

    // async getAllActiveContexts(): Promise<BookingContext[]> {
    //     return await this.contextRepo.find({
    //         where: {
    //             stage: ['selecting_service', 'selecting_staff', 'selecting_time_slot', 'collecting_contacts']
    //         }
    //     });
    // }

    async cleanupStaleContexts(olderThanHours: number = 24): Promise<number> {
        const cutoffDate = new Date();
        cutoffDate.setHours(cutoffDate.getHours() - olderThanHours);

        const result = await this.contextRepo
            .createQueryBuilder()
            .delete()
            .where('updated_at < :cutoffDate', {cutoffDate})
            .execute();

        this.logger.info(`Очищено ${result.affected} устаревших контекстов`);
        return result.affected || 0;
    }
}
