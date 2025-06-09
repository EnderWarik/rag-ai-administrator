import {Repository} from "typeorm";
import {Summary} from "@/modules/db/entities/Summary";
import {Logger} from "@/modules/logger/Logger";
import {AppDataSource} from "@/modules/db/AppDataSource";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {ISummaryService} from "@/modules/db/services/summary/repositories/ISummaryService";

export class SummaryService implements ISummaryService {
    private repository: Repository<Summary>;
    private logger: Logger;

    constructor() {
        this.repository = AppDataSource.getRepository(Summary);
        this.logger = createLogger('SummaryRepository');
    }

    async getSummary(userId: string, platform: string): Promise<string | null> {
        const summary = await this.repository.findOneBy({userId, platform});
        return summary?.summary || null;
    }

    async getSummaryData(userId: string, platform: string): Promise<Summary | null> {
        const summary = await this.repository.findOneBy({userId, platform});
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

    async updateSummary(userId: string, platform: string, summary: string, messageCount: number): Promise<void> {
        await this.repository.upsert({
            userId,
            platform,
            summary,
            messageCount
        }, ['userId', 'platform']); // upsert по уникальному ключу

        this.logger.debug(`Резюме обновлено для ${userId}:${platform}`);
    }

    async hasSummary(userId: string, platform: string): Promise<boolean> {
        return await this.repository.existsBy({userId, platform});
    }

    async deleteSummary(userId: string, platform?: string): Promise<void> {
        const where = platform ? {userId, platform} : {userId};
        await this.repository.delete(where);

        this.logger.info(`Удалены резюме пользователя ${userId}${platform ? `:${platform}` : ''}`);
    }

    async getAllUserSummaries(userId: string): Promise<Summary[]> {
        return await this.repository.find({
            where: {userId},
            order: {updatedAt: 'DESC'}
        });
    }

    async getSummariesByPlatform(platform: string, limit = 100): Promise<Summary[]> {
        return await this.repository.find({
            where: {platform},
            order: {updatedAt: 'DESC'},
            take: limit
        });
    }

    async updateMessageCount(userId: string, platform: string, messageCount: number): Promise<void> {
        await this.repository.update(
            {userId, platform},
            {messageCount}
        );

        this.logger.debug(`Обновлен счетчик сообщений для ${userId}:${platform}: ${messageCount}`);
    }

    async getSummaryStats(): Promise<{
        totalSummaries: number;
        summariesByPlatform: Record<string, number>;
        avgMessageCount: number;
    }> {
        const summaries = await this.repository.find({
            select: ['platform', 'messageCount']
        });

        const summariesByPlatform: Record<string, number> = {};
        let totalMessageCount = 0;

        for (const summary of summaries) {
            summariesByPlatform[summary.platform] = (summariesByPlatform[summary.platform] || 0) + 1;
            totalMessageCount += summary.messageCount;
        }

        return {
            totalSummaries: summaries.length,
            summariesByPlatform,
            avgMessageCount: summaries.length > 0 ? Math.round(totalMessageCount / summaries.length) : 0
        };
    }
}