import {Logger} from "@/modules/logger/Logger";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {IInputMessageAdapter} from "@/modules/message/interfaces/IInputMessageAdapter";


export class AdapterManager {
    private static instance: AdapterManager;
    private adapters: Map<string, IInputMessageAdapter> = new Map();
    private logger: Logger;

    constructor() {
        this.logger = LoggerFactory.create(this.constructor.name);
    }

    registerAdapter(platform: string, adapter: IInputMessageAdapter): void {
        this.adapters.set(platform, adapter);
        this.logger.info(`Адаптер зарегистрирован: ${platform}`);
    }

    unregisterAdapter(platform: string): void {
        this.adapters.delete(platform);
        this.logger.info(`Адаптер удален: ${platform}`);
    }

    async sendMessage(platform: string, chatId: string, content: string): Promise<void> {
        const adapter = this.adapters.get(platform);

        if (!adapter) {
            this.logger.error(`Адаптер для платформы ${platform} не найден`);
            throw new Error(`Адаптер для платформы ${platform} не найден`);
        }

        try {
            await adapter.sendMessage(chatId, content);
            this.logger.debug(`Сообщение отправлено через ${platform}`, {
                chatId,
                contentLength: content.length
            });
        } catch (error) {
            this.logger.error(`Ошибка отправки сообщения через ${platform}`, error as Error, {
                chatId,
                contentLength: content.length
            });
            throw error;
        }
    }

    hasAdapter(platform: string): boolean {
        return this.adapters.has(platform);
    }

    getAvailablePlatforms(): string[] {
        return Array.from(this.adapters.keys());
    }
}