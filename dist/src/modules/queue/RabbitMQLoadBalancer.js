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
exports.RabbitMQLoadBalancer = void 0;
const amqplib_1 = __importDefault(require("amqplib"));
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
const RabbitMQConsumer_1 = require("./RabbitMQConsumer");
const DomainEvents_1 = require("../../modules/events/DomainEvents");
class RabbitMQLoadBalancer {
    constructor(messageHandler, config = {}) {
        this.connection = null;
        this.channel = null;
        this.consumers = new Map();
        this.isRunning = false;
        this.checkInterval = null;
        this.consumerMetrics = new Map();
        this.lastScaleUpTime = 0;
        this.lastScaleDownTime = 0;
        this.messageHandler = messageHandler;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.startTime = new Date();
        // Загружаем конфигурацию из переменных окружения или используем переданные значения
        this.config = Object.assign({ scaleUpThreshold: parseInt(process.env.SCALE_UP_THRESHOLD || '80'), scaleDownThreshold: parseInt(process.env.SCALE_DOWN_THRESHOLD || '20'), minInstances: parseInt(process.env.MIN_INSTANCES || '1'), maxInstances: parseInt(process.env.MAX_INSTANCES || '10'), checkInterval: parseInt(process.env.CHECK_INTERVAL || '60000'), queueName: process.env.QUEUE_NAME || 'messages', scaleUpDelay: parseInt(process.env.SCALE_UP_DELAY || '5000'), scaleDownDelay: parseInt(process.env.SCALE_DOWN_DELAY || '30000'), enableMetrics: process.env.ENABLE_METRICS === 'true' || true }, config);
        this.metrics = {
            totalConsumers: 0,
            activeConsumers: 0,
            queueSize: 0,
            totalMessagesProcessed: 0,
            lastScaleAction: 'none',
            lastScaleTime: null,
            uptime: 0
        };
        this.logger.info('LoadBalancer инициализирован', this.config);
    }
    start() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.connect();
                yield this.startInitialConsumers();
                this.startMonitoring();
                this.isRunning = true;
                this.logger.info('LoadBalancer запущен');
            }
            catch (error) {
                this.logger.error('Ошибка запуска LoadBalancer', error);
                throw error;
            }
        });
    }
    stop() {
        return __awaiter(this, void 0, void 0, function* () {
            this.isRunning = false;
            if (this.checkInterval) {
                clearInterval(this.checkInterval);
                this.checkInterval = null;
            }
            // Останавливаем всех consumer'ов
            const stopPromises = Array.from(this.consumers.values()).map(consumer => consumer.stop().catch(err => this.logger.error(`Ошибка остановки consumer ${consumer.getId()}:`, err)));
            yield Promise.all(stopPromises);
            this.consumers.clear();
            // Закрываем соединение с RabbitMQ
            try {
                if (this.channel)
                    yield this.channel.close();
                if (this.connection)
                    yield this.connection.close();
            }
            catch (error) {
                this.logger.error('Ошибка закрытия соединения RabbitMQ', error);
            }
            this.logger.info('LoadBalancer остановлен');
        });
    }
    // Публичные методы для получения метрик
    getMetrics() {
        this.updateMetrics();
        return Object.assign({}, this.metrics);
    }
    getConsumerMetrics() {
        return Array.from(this.consumerMetrics.values());
    }
    getStatus() {
        return {
            isRunning: this.isRunning,
            consumersCount: this.consumers.size,
            queueSize: this.metrics.queueSize,
            config: this.config
        };
    }
    // Методы для ручного управления
    forceScaleUp() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.consumers.size >= this.config.maxInstances) {
                throw new Error('Достигнуто максимальное количество consumer\'ов');
            }
            yield this.scaleUp();
        });
    }
    forceScaleDown() {
        return __awaiter(this, void 0, void 0, function* () {
            if (this.consumers.size <= this.config.minInstances) {
                throw new Error('Достигнуто минимальное количество consumer\'ов');
            }
            yield this.scaleDown();
        });
    }
    connect() {
        return __awaiter(this, void 0, void 0, function* () {
            const rabbitmqUrl = process.env.RABBITMQ_URL || 'amqp://localhost';
            try {
                this.connection = yield amqplib_1.default.connect(rabbitmqUrl);
                this.channel = yield this.connection.createChannel();
                // Настраиваем обработчики событий соединения
                this.connection.on('error', (error) => {
                    this.logger.error('Ошибка соединения RabbitMQ', error);
                });
                this.connection.on('close', () => {
                    this.logger.warn('Соединение RabbitMQ закрыто');
                });
                this.logger.info('Подключение к RabbitMQ установлено');
            }
            catch (error) {
                this.logger.error('Ошибка подключения к RabbitMQ', error);
                throw error;
            }
        });
    }
    startInitialConsumers() {
        return __awaiter(this, void 0, void 0, function* () {
            const promises = [];
            for (let i = 0; i < this.config.minInstances; i++) {
                promises.push(this.createConsumer());
            }
            yield Promise.all(promises);
            this.logger.info(`Запущено ${this.config.minInstances} начальных consumer'ов`);
        });
    }
    createConsumer() {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.channel) {
                throw new Error('Channel недоступен');
            }
            const consumerId = `consumer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const consumer = new RabbitMQConsumer_1.RabbitMQConsumer(this.channel, this.messageHandler, this.config.queueName, consumerId);
            yield consumer.start();
            this.consumers.set(consumerId, consumer);
            // Инициализируем метрики для нового consumer'а
            if (this.config.enableMetrics) {
                this.consumerMetrics.set(consumerId, {
                    consumerId,
                    messagesProcessed: 0,
                    averageProcessingTime: 0,
                    lastActivityTime: new Date(),
                    errors: 0,
                    isActive: true
                });
            }
            this.updateMetrics();
            this.logger.info(`Consumer создан: ${consumerId}`);
            return consumer;
        });
    }
    removeConsumer() {
        return __awaiter(this, void 0, void 0, function* () {
            // Находим и останавливаем один из consumer'ов
            const consumerEntries = Array.from(this.consumers.entries());
            if (consumerEntries.length <= this.config.minInstances) {
                this.logger.warn('Нельзя остановить consumer: достигнуто минимальное количество');
                return;
            }
            const [consumerId, consumer] = consumerEntries[consumerEntries.length - 1];
            try {
                yield consumer.stop();
                this.consumers.delete(consumerId);
                this.consumerMetrics.delete(consumerId);
                this.updateMetrics();
                this.logger.info(`Consumer остановлен: ${consumerId}`);
            }
            catch (error) {
                this.logger.error(`Ошибка остановки consumer ${consumerId}:`, error);
            }
        });
    }
    startMonitoring() {
        this.checkInterval = setInterval(() => __awaiter(this, void 0, void 0, function* () {
            try {
                // await this.checkAndScale();
                const data = this.getMetrics();
                DomainEvents_1.DomainEvents.publish("QueueMetric", data);
            }
            catch (error) {
                this.logger.error('Ошибка при проверке масштабирования', error);
            }
        }), this.config.checkInterval);
        this.logger.info(`Мониторинг запущен с интервалом ${this.config.checkInterval}ms`);
    }
    checkAndScale() {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.channel) {
                this.logger.warn('Channel недоступен для проверки очереди');
                return;
            }
            try {
                const queueInfo = yield this.channel.checkQueue(this.config.queueName);
                const queueSize = queueInfo.messageCount;
                const currentConsumers = this.consumers.size;
                const now = Date.now();
                this.metrics.queueSize = queueSize;
                this.updateMetrics();
                this.logger.debug(`Состояние очереди: ${queueSize} сообщений, ${currentConsumers} consumer'ов`);
                // Проверяем необходимость масштабирования вверх
                if (queueSize >= this.config.scaleUpThreshold &&
                    currentConsumers < this.config.maxInstances &&
                    now - this.lastScaleUpTime > this.config.scaleUpDelay) {
                    yield this.scaleUp();
                    this.lastScaleUpTime = now;
                    this.metrics.lastScaleAction = 'up';
                    this.metrics.lastScaleTime = new Date();
                }
                // Проверяем необходимость масштабирования вниз
                else if (queueSize <= this.config.scaleDownThreshold &&
                    currentConsumers > this.config.minInstances &&
                    now - this.lastScaleDownTime > this.config.scaleDownDelay) {
                    yield this.scaleDown();
                    this.lastScaleDownTime = now;
                    this.metrics.lastScaleAction = 'down';
                    this.metrics.lastScaleTime = new Date();
                }
            }
            catch (error) {
                this.logger.error('Ошибка проверки состояния очереди', error);
            }
        });
    }
    scaleUp() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.createConsumer();
                this.logger.info(`Масштабирование вверх: теперь ${this.consumers.size} consumer'ов`);
            }
            catch (error) {
                this.logger.error('Ошибка масштабирования вверх', error);
            }
        });
    }
    scaleDown() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.removeConsumer();
                this.logger.info(`Масштабирование вниз: теперь ${this.consumers.size} consumer'ов`);
            }
            catch (error) {
                this.logger.error('Ошибка масштабирования вниз', error);
            }
        });
    }
    updateMetrics() {
        if (!this.config.enableMetrics)
            return;
        this.metrics.totalConsumers = this.consumers.size;
        this.metrics.activeConsumers = Array.from(this.consumers.values())
            .filter(consumer => consumer.isActive()).length;
        this.metrics.uptime = Date.now() - this.startTime.getTime();
    }
}
exports.RabbitMQLoadBalancer = RabbitMQLoadBalancer;
