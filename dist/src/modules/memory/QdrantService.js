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
exports.QdrantService = void 0;
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class QdrantService {
    constructor(qdrantUrl, qdrantApiKey) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.qdrantUrl = qdrantUrl;
        this.qdrantApiKey = qdrantApiKey;
    }
    healthCheck() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.logger.debug(`Проверка доступности Qdrant: ${this.qdrantUrl}/collections`);
                const response = yield fetch(`${this.qdrantUrl}/collections`, {
                    method: 'GET',
                    headers: this.getHeaders()
                });
                if (response.ok) {
                    this.logger.debug('Qdrant health check успешен');
                    return true;
                }
                else {
                    this.logger.error(`Qdrant health check failed: ${response.status} ${response.statusText}`);
                    return false;
                }
            }
            catch (error) {
                this.logger.error('Qdrant health check failed', error);
                this.logger.error(`URL: ${this.qdrantUrl}/collections`);
                return false;
            }
        });
    }
    createMemoriesCollection() {
        return __awaiter(this, arguments, void 0, function* (collectionName = 'memories') {
            try {
                const existsResponse = yield fetch(`${this.qdrantUrl}/collections/${collectionName}`, {
                    headers: this.getHeaders()
                });
                if (existsResponse.ok) {
                    this.logger.info(`Коллекция ${collectionName} уже существует`);
                    return;
                }
                const response = yield fetch(`${this.qdrantUrl}/collections/${collectionName}`, {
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
            }
            catch (error) {
                this.logger.error('Ошибка создания коллекции Qdrant', error);
                throw error;
            }
        });
    }
    createMultipleIndexes(collectionName, indexes) {
        return __awaiter(this, void 0, void 0, function* () {
            for (const index of indexes) {
                try {
                    const indexExists = yield this.indexExists(collectionName, index.fieldName);
                    if (indexExists) {
                        this.logger.info(`Индекс для поля ${index.fieldName} уже существует`);
                        continue;
                    }
                    const response = yield fetch(`${this.qdrantUrl}/collections/${collectionName}/index`, {
                        method: 'PUT',
                        headers: this.getHeaders(),
                        body: JSON.stringify({
                            field_name: index.fieldName,
                            field_schema: index.fieldType
                        })
                    });
                    if (!response.ok) {
                        const errorText = yield response.text();
                        this.logger.error(`Ошибка создания индекса ${index.fieldName}: ${response.status} ${errorText}`);
                        continue;
                    }
                    this.logger.info(`Индекс для поля ${index.fieldName} создан успешно`);
                }
                catch (error) {
                    this.logger.error(`Ошибка создания индекса ${index.fieldName}`, error);
                }
            }
        });
    }
    indexExists(collectionName, fieldName) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const collectionInfo = yield this.getCollectionInfo(collectionName);
                if (!collectionInfo || !collectionInfo.result) {
                    return false;
                }
                const payloadSchema = collectionInfo.result.payload_schema;
                if (!payloadSchema) {
                    return false;
                }
                return Object.prototype.hasOwnProperty.call(payloadSchema, fieldName);
            }
            catch (error) {
                this.logger.error(`Ошибка проверки существования индекса ${fieldName}`, error);
                return false;
            }
        });
    }
    getCollectionInfo(collectionName) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const response = yield fetch(`${this.qdrantUrl}/collections/${collectionName}`, {
                    method: 'GET',
                    headers: this.getHeaders()
                });
                if (!response.ok) {
                    return null;
                }
                return yield response.json();
            }
            catch (error) {
                this.logger.error(`Ошибка получения информации о коллекции ${collectionName}`, error);
                return null;
            }
        });
    }
    initialize() {
        return __awaiter(this, void 0, void 0, function* () {
            this.logger.debug('Инициализация Qdrant');
            const isHealthy = yield this.healthCheck();
            if (!isHealthy) {
                throw new Error('Qdrant недоступен');
            }
            const collectionName = 'memories';
            yield this.createMemoriesCollection(collectionName);
            yield this.createMultipleIndexes(collectionName, [
                { fieldName: 'userId', fieldType: 'keyword' }
            ]);
            this.logger.info('Qdrant инициализирован успешно');
        });
    }
    getHeaders() {
        const headers = {
            'Content-Type': 'application/json',
        };
        if (this.qdrantApiKey) {
            headers['Api-Key'] = this.qdrantApiKey;
        }
        return headers;
    }
}
exports.QdrantService = QdrantService;
