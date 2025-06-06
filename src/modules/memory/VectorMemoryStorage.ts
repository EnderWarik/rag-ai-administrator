import {IMemoryStorage} from './interfaces/IMemoryStorage';
import {IMemoryData} from './interfaces/IMemoryData';
import {createLogger} from '@/modules/logger/composables/loggerHelpers';
import {Logger} from '@/modules/logger/Logger';
import {OpenAIEmbeddings} from '@langchain/openai';

export class VectorMemoryStorage implements IMemoryStorage {
    private logger: Logger;
    private embeddings: OpenAIEmbeddings;
    private memories: Map<string, IMemoryData> = new Map();
    private userMemories: Map<string, string[]> = new Map();

    constructor(apiKey: string, model: string = 'text-embedding-3-small') {
        this.logger = createLogger('VectorMemoryStorage');
        this.embeddings = new OpenAIEmbeddings({
            openAIApiKey: apiKey,
            modelName: model,
        });
    }

    async store(memory: IMemoryData): Promise<void> {
        try {
            // Генерируем embedding для контента
            const embedding = await this.embeddings.embedQuery(memory.content);

            const memoryWithEmbedding: IMemoryData = {
                ...memory,
                id: memory.id || this.generateId(),
                embedding
            };

            this.memories.set(memoryWithEmbedding.id!, memoryWithEmbedding);

            // Индексируем по пользователю
            const userKey = `${memory.userId}:${memory.platform}`;
            if (!this.userMemories.has(userKey)) {
                this.userMemories.set(userKey, []);
            }
            this.userMemories.get(userKey)!.push(memoryWithEmbedding.id!);

            this.logger.debug(`Сохранено воспоминание ${memoryWithEmbedding.id} для ${memory.userId}`);
        } catch (error) {
            this.logger.error('Ошибка сохранения воспоминания', error as Error);
            throw error;
        }
    }

    async search(query: string, userId: string, limit: number = 5): Promise<IMemoryData[]> {
        try {
            const queryEmbedding = await this.embeddings.embedQuery(query);
            const userKey = `${userId}:*`; // Поиск по всем платформам пользователя

            const userMemoryIds = Array.from(this.userMemories.entries())
                .filter(([key]) => key.startsWith(userId))
                .flatMap(([, ids]) => ids);

            if (userMemoryIds.length === 0) {
                return [];
            }

            const similarities: Array<{ memory: IMemoryData; similarity: number }> = [];

            for (const memoryId of userMemoryIds) {
                const memory = this.memories.get(memoryId);
                if (!memory || !memory.embedding) continue;

                const similarity = this.cosineSimilarity(queryEmbedding, memory.embedding);
                similarities.push({memory, similarity});
            }

            // Сортируем по схожести и возвращаем топ результатов
            const results = similarities
                .sort((a, b) => b.similarity - a.similarity)
                .slice(0, limit)
                .filter(item => item.similarity > 0.3) // Фильтр минимальной схожести
                .map(item => item.memory);

            this.logger.debug(`Найдено ${results.length} релевантных воспоминаний для запроса: ${query}`);
            return results;

        } catch (error) {
            this.logger.error('Ошибка поиска воспоминаний', error as Error);
            return [];
        }
    }

    async getAll(userId: string): Promise<IMemoryData[]> {
        const userKey = `${userId}:*`;
        const userMemoryIds = Array.from(this.userMemories.entries())
            .filter(([key]) => key.startsWith(userId))
            .flatMap(([, ids]) => ids);

        return userMemoryIds
            .map(id => this.memories.get(id))
            .filter(memory => memory !== undefined) as IMemoryData[];
    }

    async delete(id: string): Promise<void> {
        const memory = this.memories.get(id);
        if (!memory) return;

        this.memories.delete(id);

        // Удаляем из пользовательского индекса
        const userKey = `${memory.userId}:${memory.platform}`;
        const userMemoryIds = this.userMemories.get(userKey);
        if (userMemoryIds) {
            const index = userMemoryIds.indexOf(id);
            if (index > -1) {
                userMemoryIds.splice(index, 1);
            }
        }

        this.logger.debug(`Удалено воспоминание ${id}`);
    }

    private cosineSimilarity(a: number[], b: number[]): number {
        if (a.length !== b.length) return 0;

        let dotProduct = 0;
        let normA = 0;
        let normB = 0;

        for (let i = 0; i < a.length; i++) {
            dotProduct += a[i] * b[i];
            normA += a[i] * a[i];
            normB += b[i] * b[i];
        }

        const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
        return magnitude === 0 ? 0 : dotProduct / magnitude;
    }

    private generateId(): string {
        return `mem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
}

// Альтернативная реализация для Qdrant
export class QdrantMemoryStorage implements IMemoryStorage {
    private logger: Logger;
    private embeddings: OpenAIEmbeddings;
    private qdrantUrl: string;
    private qdrantApiKey?: string;
    private collectionName: string = 'memories';

    constructor(
        apiKey: string,
        qdrantUrl: string,
        qdrantApiKey?: string,
        embeddingModel: string = 'text-embedding-3-small'
    ) {
        this.logger = createLogger('QdrantMemoryStorage');
        this.qdrantUrl = qdrantUrl;
        this.qdrantApiKey = qdrantApiKey;
        this.embeddings = new OpenAIEmbeddings({
            openAIApiKey: apiKey,
            modelName: embeddingModel,
        });
    }

    async store(memory: IMemoryData): Promise<void> {
        try {
            const embedding = await this.embeddings.embedQuery(memory.content);
            const id = memory.id || this.generateId();

            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
            };

            if (this.qdrantApiKey) {
                headers['Api-Key'] = this.qdrantApiKey;
            }

            const response = await fetch(`${this.qdrantUrl}/collections/${this.collectionName}/points`, {
                method: 'PUT',
                headers,
                body: JSON.stringify({
                    points: [{
                        id,
                        vector: embedding,
                        payload: {
                            userId: memory.userId,
                            platform: memory.platform,
                            content: memory.content,
                            extractedAt: memory.extractedAt.toISOString(),
                            metadata: memory.metadata || {}
                        }
                    }]
                })
            });

            if (!response.ok) {
                throw new Error(`Qdrant error: ${response.status} ${response.statusText}`);
            }

            this.logger.debug(`Сохранено воспоминание в Qdrant: ${id}`);
        } catch (error) {
            this.logger.error('Ошибка сохранения в Qdrant', error as Error);
            throw error;
        }
    }

    async search(query: string, userId: string, limit: number = 5): Promise<IMemoryData[]> {
        try {
            const queryEmbedding = await this.embeddings.embedQuery(query);

            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
            };

            if (this.qdrantApiKey) {
                headers['Api-Key'] = this.qdrantApiKey;
            }

            const response = await fetch(`${this.qdrantUrl}/collections/${this.collectionName}/points/search`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    vector: queryEmbedding,
                    filter: {
                        must: [
                            {key: 'userId', match: {value: userId}}
                        ]
                    },
                    limit,
                    with_payload: true,
                    score_threshold: 0.3
                })
            });

            if (!response.ok) {
                throw new Error(`Qdrant search error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            return data.result.map((item: any) => ({
                id: item.id,
                userId: item.payload.userId,
                platform: item.payload.platform,
                content: item.payload.content,
                extractedAt: new Date(item.payload.extractedAt),
                metadata: item.payload.metadata
            }));

        } catch (error) {
            this.logger.error('Ошибка поиска в Qdrant', error as Error);
            return [];
        }
    }

    async getAll(userId: string): Promise<IMemoryData[]> {
        // Реализация получения всех воспоминаний пользователя из Qdrant
        // Для краткости опущена, но логика аналогична search без vector запроса
        return [];
    }

    async delete(id: string): Promise<void> {
        try {
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
            };

            if (this.qdrantApiKey) {
                headers['Api-Key'] = this.qdrantApiKey;
            }

            const response = await fetch(`${this.qdrantUrl}/collections/${this.collectionName}/points/delete`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    points: [id]
                })
            });

            if (!response.ok) {
                throw new Error(`Qdrant delete error: ${response.status} ${response.statusText}`);
            }

            this.logger.debug(`Удалено воспоминание из Qdrant: ${id}`);
        } catch (error) {
            this.logger.error('Ошибка удаления из Qdrant', error as Error);
            throw error;
        }
    }

    private generateId(): string {
        return `mem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
}