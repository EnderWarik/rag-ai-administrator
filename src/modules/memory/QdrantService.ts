import {createLogger} from '@/modules/logger/composables/loggerHelpers';
import {Logger} from '@/modules/logger/Logger';

export class QdrantService {
    private logger: Logger;
    private qdrantUrl: string;
    private qdrantApiKey?: string;

    constructor(qdrantUrl: string, qdrantApiKey?: string) {
        this.logger = createLogger('QdrantService');
        this.qdrantUrl = qdrantUrl;
        this.qdrantApiKey = qdrantApiKey;
    }

    /** Проверяет доступность Qdrant */
    async healthCheck(): Promise<boolean> {
        try {
            this.logger.debug(`Проверка доступности Qdrant: ${this.qdrantUrl}/collections`);
            // Используем /collections вместо /health
            const response = await fetch(`${this.qdrantUrl}/collections`, {
                method: 'GET',
                headers: this.getHeaders()
            });

            if (response.ok) {
                this.logger.debug('Qdrant health check успешен');
                return true;
            } else {
                this.logger.error(`Qdrant health check failed: ${response.status} ${response.statusText}`);
                return false;
            }
        } catch (error) {
            this.logger.error('Qdrant health check failed', error as Error);
            this.logger.error(`URL: ${this.qdrantUrl}/collections`);
            return false;
        }
    }

    /** Создает коллекцию для воспоминаний */
    async createMemoriesCollection(collectionName: string = 'memories'): Promise<void> {
        try {
            // Проверяем, существует ли коллекция
            const existsResponse = await fetch(`${this.qdrantUrl}/collections/${collectionName}`, {
                headers: this.getHeaders()
            });

            if (existsResponse.ok) {
                this.logger.info(`Коллекция ${collectionName} уже существует`);
                return;
            }

            // Создаем коллекцию
            const response = await fetch(`${this.qdrantUrl}/collections/${collectionName}`, {
                method: 'PUT',
                headers: this.getHeaders(),
                body: JSON.stringify({
                    vectors: {
                        size: 1536, // Размер вектора для text-embedding-3-small
                        distance: 'Cosine'
                    },
                    optimizers_config: {
                        default_segment_number: 2
                    },
                    replication_factor: 1
                })
            });

            if (!response.ok) {
                throw new Error(`Failed to create collection: ${response.status} ${response.statusText}`);
            }

            this.logger.info(`Коллекция ${collectionName} создана успешно`);
        } catch (error) {
            this.logger.error('Ошибка создания коллекции Qdrant', error as Error);
            throw error;
        }
    }

    /** Создает индекс для быстрого поиска по userId */
    async createPayloadIndex(collectionName: string = 'memories'): Promise<void> {
        try {
            const response = await fetch(`${this.qdrantUrl}/collections/${collectionName}/index`, {
                method: 'PUT',
                headers: this.getHeaders(),
                body: JSON.stringify({
                    field_name: 'userId',
                    field_schema: 'keyword'
                })
            });

            if (!response.ok) {
                throw new Error(`Failed to create index: ${response.status} ${response.statusText}`);
            }

            this.logger.info(`Индекс для userId создан в коллекции ${collectionName}`);
        } catch (error) {
            this.logger.error('Ошибка создания индекса', error as Error);
            throw error;
        }
    }

    /** Инициализирует Qdrant для работы с воспоминаниями */
    async initialize(): Promise<void> {
        this.logger.info('Инициализация Qdrant...');

        // Проверяем доступность
        const isHealthy = await this.healthCheck();
        if (!isHealthy) {
            throw new Error('Qdrant недоступен');
        }

        // Создаем коллекцию и индексы
        await this.createMemoriesCollection();
        await this.createPayloadIndex();

        this.logger.info('Qdrant инициализирован успешно');
    }

    private getHeaders(): Record<string, string> {
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };

        if (this.qdrantApiKey) {
            headers['Api-Key'] = this.qdrantApiKey;
        }

        return headers;
    }
}