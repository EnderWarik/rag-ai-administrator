import * as cron from 'node-cron';
import {Logger} from '@/modules/logger/Logger';
import {LoggerFactory} from '@/modules/logger/LoggerFactory';
import {TaskOptions} from "node-cron";
import {JsonCacheService} from "@/modules/integrations/y2clients/sync-data/YClientsCacheService";

export class YClientsSyncScheduler {
    private logger: Logger;
    private syncService: JsonCacheService;
    private isRunning = false;

    constructor(syncService: JsonCacheService) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.syncService = syncService;
    }

    start(): void {
        cron.schedule('0 2 * * *', async () => {
            await this.performSync();
        }, {
            timezone: "Europe/Moscow"
        });

        this.logger.info("YClients синхронизация запланирована: ежедневно в 02:00 и каждые 4 часа в рабочее время");
    }

    async performSync(): Promise<void> {
        if (this.isRunning) {
            this.logger.warn("Синхронизация уже выполняется, пропускаем");
            return;
        }

        this.isRunning = true;
        const startTime = Date.now();

        try {
            this.logger.info("Начинаем синхронизацию с YClients");

            await this.syncService.syncAll();

            const duration = Date.now() - startTime;
            this.logger.info(`Синхронизация завершена успешно за ${duration}ms`);
            await this.notifyAdminSuccess(duration);

        } catch (error) {
            this.logger.error("Ошибка синхронизации", error as Error);
            await this.notifyAdminError(error as Error);

        } finally {
            this.isRunning = false;
        }
    }

    async forceSyncNow(): Promise<void> {
        this.logger.info("Принудительная синхронизация запущена");
        await this.performSync();
    }

    private async notifyAdminSuccess(duration: number): Promise<void> {
        try {
            // Здесь можно отправить уведомление в админский чат Telegram
            // const { DomainEvents } = await import("@/modules/events/DomainEvents");
            // DomainEvents.publish("YClientsSyncSuccess", { duration });
        } catch (error) {
            this.logger.warn("Не удалось отправить уведомление о успешной синхронизации", error as Error);
        }
    }

    private async notifyAdminError(error: Error): Promise<void> {
        try {
            // Здесь можно отправить уведомление об ошибке в админский чат
            // const { DomainEvents } = await import("@/modules/events/DomainEvents");
            // DomainEvents.publish("YClientsSyncError", { error: error.message });
        } catch (notifyError) {
            this.logger.warn("Не удалось отправить уведомление об ошибке синхронизации", notifyError as Error);
        }
    }

}
