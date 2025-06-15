import {Repository} from "typeorm";
import {Summary} from "@/modules/db/entities/Summary";
import {Logger} from "@/modules/logger/Logger";
import {AppDataSource} from "@/modules/db/AppDataSource";
import {ISummaryService} from "@/modules/db/services/summary/repositories/ISummaryService";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class SummaryService implements ISummaryService {
    private repository: Repository<Summary>;
    private logger: Logger;

    constructor() {
        this.repository = AppDataSource.getRepository(Summary);
        this.logger = LoggerFactory.createWithAdminNotifier('SummaryRepository');
    }

    async getSummary(userId: string): Promise<string | null> {
        const summary = await this.repository.findOneBy({userId});
        return summary?.summary || null;
    }

    async getSummaryData(userId: string): Promise<Summary | null> {
        const summary = await this.repository.findOneBy({userId});
        return summary || null;
    }

    async createSummary(userId: string, platform: string, summary: string, messageCount: number): Promise<void> {
        await this.repository.save({
            userId,
            platform,
            summary,
            messageCount
        });

        this.logger.debug(`Создано резюме для ${userId}:${platform}`);
    }

    async updateSummary(userId: string, summary: string, messageCount: number): Promise<void> {
        await this.repository.upsert({
            userId,
            summary,
            messageCount
        }, ['userId']);

        this.logger.debug(`Резюме обновлено для ${userId}`);
    }

    async hasSummary(userId: string): Promise<boolean> {
        return await this.repository.existsBy({userId});
    }

    async deleteSummary(userId: string,): Promise<void> {
        const where = {userId}
        await this.repository.delete(where);

        this.logger.info(`Удалены резюме пользователя ${userId}`);
    }
}