import {IMemoryStorage} from './interfaces/IMemoryStorage';
import {IMemoryData} from './interfaces/IMemoryData';
import {createLogger} from '@/modules/logger/composables/loggerHelpers';
import {Logger} from '@/modules/logger/Logger';
import {OpenAIEmbeddings} from '@langchain/openai';
import {QdrantService} from './QdrantService';
import {randomUUID} from 'crypto';

export class QdrantMemoryStorage implements IMemoryStorage {
    private logger: Logger;
    private embeddings: OpenAIEmbeddings;
    private qdrantService: QdrantService;
    private collectionName: string = 'memories';

    constructor(
        openaiApiKey: string,
        qdrantUrl: string,
        qdrantApiKey?: string,
        embeddingModel: string = 'text-embedding-3-small',
        collectionName: string = 'memories'
    ) {
        this.logger = createLogger('QdrantMemoryStorage');
        this.collectionName = collectionName;
        this.qdrantService = new QdrantService(qdrantUrl, qdrantApiKey);
        this.embeddings = new OpenAIEmbeddings({
            openAIApiKey: openaiApiKey,
            model: embeddingModel,
        });
        this.initialize()
    }

    /** Инициализация хранилища */
    async initialize(): Promise<void> {
        await this.qdrantService.initialize();
    }

    async store(memory: IMemoryData): Promise<void> {
        try {
            const context = memory.metadata.context + memory.content + " "
            const embedding = await this.embeddings.embedQuery(context);
            const id = memory.id || randomUUID(); // Используем crypto.randomUUID()

            const headers = this.getHeaders();

            const response = await fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points`, {
                method: 'PUT',
                headers,
                body: JSON.stringify({
                    points: [{
                        id, // Теперь это валидный UUID
                        vector: embedding,
                        payload: {
                            userId: memory.userId,
                            platform: memory.platform,
                            content: context,
                            extractedAt: memory.extractedAt.toISOString(),
                            metadata: memory.metadata || {}
                        }
                    }]
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Qdrant error: ${response.status} ${response.statusText} - ${errorText}`);
            }

            this.logger.debug(`Сохранено воспоминание в Qdrant: ${id}`);
        } catch (error) {
            this.logger.error('Ошибка сохранения в Qdrant', error as Error);
            throw error;
        }
    }

    async search(query: string, userId: string, limit: number = 5, platform?: string,): Promise<IMemoryData[]> {
        try {
            console.log(`🔍 Поиск в Qdrant: "${query}" для пользователя ${userId}${platform ? ` на платформе ${platform}` : ''}`);

            const queryEmbedding = await this.embeddings.embedQuery(query);
            const headers = this.getHeaders();

            // Формируем фильтр
            const filter: any = {
                must: [
                    {key: 'userId', match: {value: userId}}
                ]
            };

            // Добавляем фильтр по платформе если указан
            if (platform) {
                filter.must.push({key: 'platform', match: {value: platform}});
            }

            console.log('🎯 Фильтр для поиска:', JSON.stringify(filter, null, 2));

            const response = await fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points/search`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    vector: queryEmbedding,
                    filter,
                    limit,
                    with_payload: true,
                    score_threshold: 0.3
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Qdrant search error: ${response.status} ${response.statusText} - ${errorText}`);
            }

            const data = await response.json();
            console.log('📊 Результаты поиска от Qdrant:', data.result?.length || 0, 'записей');

            if (data.result && data.result.length > 0) {
                console.log('🎯 Найденные записи:');
                data.result.forEach((item: any, index: number) => {
                    console.log(`  ${index + 1}. Score: ${item.score}, Content: "${item.payload.content}"`);
                });
            } else {
                console.log('❌ Записи не найдены');
            }

            const results = data.result.map((item: any) => ({
                id: item.id,
                userId: item.payload.userId,
                platform: item.payload.platform,
                content: item.payload.content,
                extractedAt: new Date(item.payload.extractedAt),
                metadata: item.payload.metadata,
                similarity: item.score // Добавляем скор схожести
            }));

            this.logger.debug(`Найдено ${results.length} релевантных воспоминаний для запроса: ${query}`);
            return results;

        } catch (error) {
            this.logger.error('Ошибка поиска в Qdrant', error as Error);
            return [];
        }
    }

    async getAll(userId: string, platform?: string): Promise<IMemoryData[]> {
        try {
            const headers = this.getHeaders();

            // Формируем фильтр
            const filter: any = {
                must: [
                    {key: 'userId', match: {value: userId}}
                ]
            };

            if (platform) {
                filter.must.push({key: 'platform', match: {value: platform}});
            }

            const response = await fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points/scroll`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    filter,
                    limit: 1000, // Максимум записей
                    with_payload: true,
                    with_vector: false // Векторы не нужны для getAll
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Qdrant scroll error: ${response.status} ${response.statusText} - ${errorText}`);
            }

            const data = await response.json();

            return data.result.points.map((item: any) => ({
                id: item.id,
                userId: item.payload.userId,
                platform: item.payload.platform,
                content: item.payload.content,
                extractedAt: new Date(item.payload.extractedAt),
                metadata: item.payload.metadata
            }));

        } catch (error) {
            this.logger.error('Ошибка получения всех воспоминаний из Qdrant', error as Error);
            return [];
        }
    }

    async delete(id: string): Promise<void> {
        try {
            const headers = this.getHeaders();

            const response = await fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points/delete`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    points: [id]
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Qdrant delete error: ${response.status} ${response.statusText} - ${errorText}`);
            }

            this.logger.debug(`Удалено воспоминание из Qdrant: ${id}`);
        } catch (error) {
            this.logger.error('Ошибка удаления из Qdrant', error as Error);
            throw error;
        }
    }

    async debugUserMemories(userId: string, platform?: string): Promise<void> {
        try {
            console.log(`🔍 Отладка: проверяем все записи для ${userId}${platform ? `:${platform}` : ''}`);

            const allMemories = await this.getAll(userId, platform);

            console.log(`📊 Всего найдено записей: ${allMemories.length}`);

            allMemories.forEach((memory, index) => {
                console.log(`  ${index + 1}. ID: ${memory.id}`);
                console.log(`     Content: "${memory.content}"`);
                console.log(`     Platform: ${memory.platform}`);
                console.log(`     UserId: ${memory.userId}`);
                console.log(`     Metadata:`, memory.metadata);
                console.log('     ---');
            });

        } catch (error) {
            console.error('Ошибка отладки:', error);
        }
    }

    private getHeaders(): Record<string, string> {
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };

        if (process.env.QDRANT_API_KEY) {
            headers['Api-Key'] = process.env.QDRANT_API_KEY;
        }

        return headers;
    }
}