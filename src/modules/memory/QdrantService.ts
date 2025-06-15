import {Logger} from '@/modules/logger/Logger';
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class QdrantService {
    private logger: Logger;
    private qdrantUrl: string;
    private qdrantApiKey?: string;

    constructor(qdrantUrl: string, qdrantApiKey?: string) {
        this.logger = LoggerFactory.createWithAdminNotifier('QdrantService');
        this.qdrantUrl = qdrantUrl;
        this.qdrantApiKey = qdrantApiKey;
    }

    async healthCheck(): Promise<boolean> {
        try {
            this.logger.debug(`Проверка доступности Qdrant: ${this.qdrantUrl}/collections`);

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

    async createMemoriesCollection(collectionName: string = 'memories'): Promise<void> {
        try {
            const existsResponse = await fetch(`${this.qdrantUrl}/collections/${collectionName}`, {
                headers: this.getHeaders()
            });

            if (existsResponse.ok) {
                this.logger.info(`Коллекция ${collectionName} уже существует`);
                return;
            }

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

    async createMultipleIndexes(collectionName: string, indexes: Array<{
        fieldName: string,
        fieldType: string
    }>): Promise<void> {
        for (const index of indexes) {
            try {
                const indexExists = await this.indexExists(collectionName, index.fieldName);

                if (indexExists) {
                    this.logger.info(`Индекс для поля ${index.fieldName} уже существует`);
                    continue;
                }

                const response = await fetch(`${this.qdrantUrl}/collections/${collectionName}/index`, {
                    method: 'PUT',
                    headers: this.getHeaders(),
                    body: JSON.stringify({
                        field_name: index.fieldName,
                        field_schema: index.fieldType
                    })
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    this.logger.error(`Ошибка создания индекса ${index.fieldName}: ${response.status} ${errorText}`);
                    continue;
                }

                this.logger.info(`Индекс для поля ${index.fieldName} создан успешно`);
            } catch (error) {
                this.logger.error(`Ошибка создания индекса ${index.fieldName}`, error as Error);
            }
        }
    }

    async indexExists(collectionName: string, fieldName: string): Promise<boolean> {
        try {
            const collectionInfo = await this.getCollectionInfo(collectionName);

            if (!collectionInfo || !collectionInfo.result) {
                return false;
            }
            const payloadSchema = collectionInfo.result.payload_schema;
            if (!payloadSchema) {
                return false;
            }

            return Object.prototype.hasOwnProperty.call(payloadSchema, fieldName);
        } catch (error) {
            this.logger.error(`Ошибка проверки существования индекса ${fieldName}`, error as Error);
            return false;
        }
    }

    async getCollectionInfo(collectionName: string): Promise<any> {
        try {
            const response = await fetch(`${this.qdrantUrl}/collections/${collectionName}`, {
                method: 'GET',
                headers: this.getHeaders()
            });

            if (!response.ok) {
                return null;
            }

            return await response.json();
        } catch (error) {
            this.logger.error(`Ошибка получения информации о коллекции ${collectionName}`, error as Error);
            return null;
        }
    }

    async initialize(): Promise<void> {
        this.logger.debug('Инициализация Qdrant');

        const isHealthy = await this.healthCheck();
        if (!isHealthy) {
            throw new Error('Qdrant недоступен');
        }

        const collectionName = 'memories'
        await this.createMemoriesCollection(collectionName);
        await this.createMultipleIndexes(collectionName, [
            {fieldName: 'userId', fieldType: 'keyword'}
        ]);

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