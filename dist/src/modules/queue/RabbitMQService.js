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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RabbitMQService = void 0;
const amqplib_1 = __importDefault(require("amqplib"));
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class RabbitMQService {
    constructor(config) {
        this.config = config;
        this.connection = null;
        this.channel = null;
        this.isConnected = false;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    connect() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.connection = yield amqplib_1.default.connect(this.config.url);
                this.channel = yield this.connection.createChannel();
                yield this.setupExchangeAndQueue();
                this.setupConnectionHandlers();
                this.isConnected = true;
                this.logger.info('RabbitMQ connected successfully');
            }
            catch (error) {
                this.logger.error('Failed to connect to RabbitMQ', error);
                throw error;
            }
        });
    }
    disconnect() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                if (this.channel)
                    yield this.channel.close();
                if (this.connection)
                    yield this.connection.close();
                this.isConnected = false;
                this.logger.info('RabbitMQ disconnected');
            }
            catch (error) {
                this.logger.error('Error disconnecting from RabbitMQ', error);
            }
        });
    }
    add(message) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.isConnected || !this.channel) {
                throw new Error('RabbitMQ not connected');
            }
            try {
                if (Array.isArray(message)) {
                    yield this.publishBatchAsSingle(message);
                }
                else {
                    yield this.publishSingleMessage(message);
                }
            }
            catch (error) {
                this.logger.error('Failed to publish message', error);
                throw error;
            }
        });
    }
    // isHealthy(): boolean {
    //     return this.isConnected && this.channel !== null;
    // }
    //
    // async getQueueInfo(queueName: string): Promise<any> {
    //     if (!this.channel) {
    //         throw new Error('Channel not available');
    //     }
    //     return await this.channel.checkQueue(queueName);
    // }
    publishSingleMessage(message) {
        return __awaiter(this, void 0, void 0, function* () {
            const routingKey = `message.${message.platform}.${message.type}`;
            const payload = JSON.stringify(Object.assign(Object.assign({}, message), { publishedAt: new Date(), messageType: 'single' }));
            const published = this.channel.publish(this.config.exchange, routingKey, Buffer.from(payload), {
                persistent: true,
                messageId: message.id,
                timestamp: Date.now(),
                headers: {
                    platform: message.platform,
                    messageType: message.type,
                    userId: message.userId,
                    chatId: message.chatId
                }
            });
            if (!published) {
                throw new Error('Failed to publish message to RabbitMQ');
            }
            this.logger.debug(`Published single message ${message.id} (${message.type})`);
        });
    }
    publishBatchAsSingle(messages) {
        return __awaiter(this, void 0, void 0, function* () {
            if (messages.length === 0)
                return;
            const combined = messages.map(msg => JSON.stringify(Object.assign(Object.assign({}, msg), { publishedAt: new Date(), messageType: 'batch' }))).join('\n');
            const first = messages[0];
            const routingKey = `message.${first.platform}.batch`;
            const published = this.channel.publish(this.config.exchange, routingKey, Buffer.from(combined), {
                persistent: true,
                messageId: `batch_${Date.now()}`,
                timestamp: Date.now(),
                headers: {
                    platform: first.platform,
                    messageType: 'batch',
                    userId: first.userId,
                    chatId: first.chatId,
                    batchSize: messages.length
                }
            });
            if (!published) {
                throw new Error('Failed to publish batch message to RabbitMQ');
            }
            this.logger.info(`Published combined batch (${messages.length} messages)`);
        });
    }
    setupExchangeAndQueue() {
        return __awaiter(this, void 0, void 0, function* () {
            const { exchange, queues } = this.config;
            yield this.channel.assertExchange(exchange, 'topic', { durable: true });
            // Dead Letter Queue
            yield this.channel.assertQueue(queues.deadLetter, { durable: true });
            // Single messages queue
            const opts = {
                durable: true,
                arguments: {
                    'x-dead-letter-exchange': '',
                    'x-dead-letter-routing-key': queues.deadLetter,
                    'x-message-ttl': 24 * 60 * 60 * 1000
                }
            };
            yield this.channel.assertQueue(queues.messages, opts);
            // Bind only message.*.* and batch routing to same queue
            yield this.channel.bindQueue(queues.messages, exchange, 'message.*.*');
            yield this.channel.bindQueue(queues.messages, exchange, 'message.*.batch');
            this.logger.info('RabbitMQ queue and exchange configured');
        });
    }
    setupConnectionHandlers() {
        this.connection.on('error', (error) => {
            this.logger.error('RabbitMQ connection error', error);
            this.isConnected = false;
        });
        this.connection.on('close', () => {
            this.logger.warn('RabbitMQ connection closed');
            this.isConnected = false;
            this.reconnect();
        });
        this.channel.on('error', (error) => {
            this.logger.error('RabbitMQ channel error', error);
        });
        this.channel.on('close', () => {
            this.logger.warn('RabbitMQ channel closed');
        });
    }
    reconnect() {
        return __awaiter(this, void 0, void 0, function* () {
            let attempts = 0;
            const maxAttempts = this.config.retryAttempts;
            while (attempts < maxAttempts && !this.isConnected) {
                try {
                    attempts++;
                    this.logger.info(`Reconnecting to RabbitMQ (attempt ${attempts} of ${maxAttempts})`);
                    yield new Promise(resolve => setTimeout(resolve, this.config.retryDelay));
                    yield this.connect();
                    break;
                }
                catch (error) {
                    this.logger.error(`Reconnection attempt ${attempts} failed`, error);
                    if (attempts === maxAttempts) {
                        this.logger.error('Max reconnection attempts reached. Manual intervention required.');
                        process.exit(1);
                    }
                }
            }
        });
    }
}
exports.RabbitMQService = RabbitMQService;
