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
exports.QdrantMemoryStorage = void 0;
const openai_1 = require("@langchain/openai");
const QdrantService_1 = require("./QdrantService");
const crypto_1 = require("crypto");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class QdrantMemoryStorage {
    constructor(config) {
        this.collectionName = 'memories';
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.collectionName = config.collectionName;
        this.qdrantService = new QdrantService_1.QdrantService(config.qdrantUrl, config.qdrantApiKey);
        this.embeddings = new openai_1.OpenAIEmbeddings({
            openAIApiKey: config.openaiApiKey,
            model: config.embeddingModel,
        });
        this.initialize();
    }
    initialize() {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.qdrantService.initialize();
        });
    }
    store(memory) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            try {
                const context = ((_a = memory.metadata) === null || _a === void 0 ? void 0 : _a.context) + " " + memory.content;
                const embedding = yield this.embeddings.embedQuery(context);
                const id = memory.id || (0, crypto_1.randomUUID)();
                const headers = this.getHeaders();
                const response = yield fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points`, {
                    method: 'PUT',
                    headers,
                    body: JSON.stringify({
                        points: [{
                                id,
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
                    const errorText = yield response.text();
                    throw new Error(`Qdrant error: ${response.status} ${response.statusText} - ${errorText}`);
                }
                this.logger.debug(`Сохранено воспоминание в Qdrant: ${id}`);
            }
            catch (error) {
                this.logger.error('Ошибка сохранения в Qdrant', error);
                throw error;
            }
        });
    }
    search(query_1, userId_1, platform_1) {
        return __awaiter(this, arguments, void 0, function* (query, userId, platform, limit = 5) {
            try {
                this.logger.debug(`Поиск в Qdrant: "${query}" для пользователя ${userId}${platform ? ` на платформе ${platform}` : ''}`);
                const queryEmbedding = yield this.embeddings.embedQuery(query);
                const headers = this.getHeaders();
                const filter = {
                    must: [
                        { key: 'userId', match: { value: userId } }
                    ]
                };
                if (platform) {
                    filter.must.push({ key: 'platform', match: { value: platform } });
                }
                const response = yield fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points/search`, {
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
                    const errorText = yield response.text();
                    throw new Error(`Qdrant search error: ${response.status} ${response.statusText} - ${errorText}`);
                }
                const data = yield response.json();
                if (data.result && data.result.length > 0) {
                    this.logger.debug('Найденные записи:');
                    data.result.forEach((item, index) => {
                        this.logger.debug(`  ${index + 1}. Score: ${item.score}, Content: "${item.payload.content}"`);
                    });
                }
                const results = data.result.map((item) => ({
                    id: item.id,
                    userId: item.payload.userId,
                    platform: item.payload.platform,
                    content: item.payload.content,
                    extractedAt: new Date(item.payload.extractedAt),
                    metadata: item.payload.metadata,
                    similarity: item.score
                }));
                this.logger.debug(`Найдено ${results.length} релевантных воспоминаний для запроса: ${query}`);
                return results;
            }
            catch (error) {
                this.logger.error('Ошибка поиска в Qdrant', error);
                return [];
            }
        });
    }
    getAll(userId, platform) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const headers = this.getHeaders();
                // Формируем фильтр
                const filter = {
                    must: [
                        { key: 'userId', match: { value: userId } }
                    ]
                };
                if (platform) {
                    filter.must.push({ key: 'platform', match: { value: platform } });
                }
                const response = yield fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points/scroll`, {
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
                    const errorText = yield response.text();
                    throw new Error(`Qdrant scroll error: ${response.status} ${response.statusText} - ${errorText}`);
                }
                const data = yield response.json();
                return data.result.points.map((item) => ({
                    id: item.id,
                    userId: item.payload.userId,
                    platform: item.payload.platform,
                    content: item.payload.content,
                    extractedAt: new Date(item.payload.extractedAt),
                    metadata: item.payload.metadata
                }));
            }
            catch (error) {
                this.logger.error('Ошибка получения всех воспоминаний из Qdrant', error);
                return [];
            }
        });
    }
    delete(id) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const headers = this.getHeaders();
                const response = yield fetch(`${process.env.QDRANT_URL}/collections/${this.collectionName}/points/delete`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                        points: [id]
                    })
                });
                if (!response.ok) {
                    const errorText = yield response.text();
                    throw new Error(`Qdrant delete error: ${response.status} ${response.statusText} - ${errorText}`);
                }
                this.logger.debug(`Удалено воспоминание из Qdrant: ${id}`);
            }
            catch (error) {
                this.logger.error('Ошибка удаления из Qdrant', error);
                throw error;
            }
        });
    }
    debugUserMemories(userId, platform) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                console.log(`🔍 Отладка: проверяем все записи для ${userId}${platform ? `:${platform}` : ''}`);
                const allMemories = yield this.getAll(userId, platform);
                console.log(`📊 Всего найдено записей: ${allMemories.length}`);
                allMemories.forEach((memory, index) => {
                    console.log(`  ${index + 1}. ID: ${memory.id}`);
                    console.log(`     Content: "${memory.content}"`);
                    console.log(`     Platform: ${memory.platform}`);
                    console.log(`     UserId: ${memory.userId}`);
                    console.log(`     Metadata:`, memory.metadata);
                    console.log('     ---');
                });
            }
            catch (error) {
                console.error('Ошибка отладки:', error);
            }
        });
    }
    getHeaders() {
        const headers = {
            'Content-Type': 'application/json',
        };
        if (process.env.QDRANT_API_KEY) {
            headers['Api-Key'] = process.env.QDRANT_API_KEY;
        }
        return headers;
    }
}
exports.QdrantMemoryStorage = QdrantMemoryStorage;
