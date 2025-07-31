"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnvConfigManager = void 0;
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
const constants_1 = require("../../modules/config/constants");
const process = __importStar(require("node:process"));
class EnvConfigManager {
    constructor() {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    getYAdminApiConfig() {
        this.validateEnvKeys([
            "YADMIN_URL",
            "YADMIN_TOKEN",
        ]);
        return {
            baseURL: process.env.YADMIN_URL,
            apiKey: process.env.YADMIN_TOKEN,
            timeout: 10000,
            retries: 3,
        };
    }
    getEnableFunctionsConfig() {
        this.validateEnvKeys([
            "ENABLE_WHATSAPP",
        ]);
        return {
            isWhatsAppEnabled: process.env.ENABLE_WHATSAPP === "true",
        };
    }
    getYClientsConfig() {
        this.validateEnvKeys([
            "YCLIENTS_API_URL",
            "YCLIENTS_BEARER_TOKEN",
            "YCLIENTS_USER_TOKEN"
        ]);
        return {
            apiUrl: process.env.YCLIENTS_API_URL,
            bearerToken: process.env.YCLIENTS_BEARER_TOKEN,
            userToken: process.env.YCLIENTS_USER_TOKEN,
        };
    }
    getAiToken() {
        this.validateEnvKeys(["AI_API_KEY"]);
        return process.env.AI_API_KEY;
    }
    getTelegramAdminConfig() {
        this.validateEnvKeys([
            "TELEGRAM_ADMIN_BOT_TOKEN",
            "TELEGRAM_ADMIN_GROUP_ID",
            "TELEGRAM_QR_TOPIC_ID",
            "TELEGRAM_ERROR_TOPIC_ID",
            "TELEGRAM_OPERATOR_NOTIFICATION_HELP_USER_TOPIC_ID"
        ]);
        return {
            botToken: process.env.TELEGRAM_ADMIN_BOT_TOKEN,
            adminGroupChatId: process.env.TELEGRAM_ADMIN_GROUP_ID,
            qrCodeTopicId: parseInt(process.env.TELEGRAM_QR_TOPIC_ID),
            errorTopicId: parseInt(process.env.TELEGRAM_ERROR_TOPIC_ID),
            operatorNotificationHelpUserTopicId: parseInt(process.env.TELEGRAM_OPERATOR_NOTIFICATION_HELP_USER_TOPIC_ID),
            telegramStatsTopicId: parseInt(process.env.TELEGRAM_STATS_TOPIC_ID || "0") || null
        };
    }
    getMessageBufferConfig() {
        return {
            messageBufferEnabled: process.env.MESSAGE_BUFFER_ENABLED === 'true',
            messageBufferTimeout: parseInt(process.env.MESSAGE_BUFFER_TIMEOUT || '0') || constants_1.DEFAULT_MESSAGE_QUEUE_BUFFER_TIMEOUT
        };
    }
    getLoadBalancerConfig() {
        //todo: вынести в энвы
        return {
            scaleUpThreshold: parseInt(process.env.SCALE_UP_THRESHOLD || '80'),
            scaleDownThreshold: parseInt(process.env.SCALE_DOWN_THRESHOLD || '20'),
            minInstances: parseInt(process.env.MIN_INSTANCES || '1'),
            maxInstances: parseInt(process.env.MAX_INSTANCES || '10'),
            checkInterval: parseInt(process.env.CHECK_INTERVAL || '60000'), // 1 минута
            queueName: process.env.RABBITMQ_QUEUE_MESSAGES || 'messages',
            scaleUpDelay: parseInt(process.env.SCALE_UP_DELAY || '5000'), // 5 секунд
            scaleDownDelay: parseInt(process.env.SCALE_DOWN_DELAY || '30000'), // 30 секунд
            enableMetrics: process.env.ENABLE_METRICS === 'true' || true,
        };
    }
    getWhatsAppAdapterConfig() {
        return {
            sessionPath: './whatsapp-session',
            qrCodeInTerminal: false,
            allowedNumbers: [],
        };
    }
    getTelegramBotToken() {
        this.validateEnvKeys(["TELEGRAM_BOT_TOKEN"]);
        return process.env.TELEGRAM_BOT_TOKEN;
    }
    getRabbitMQConfig() {
        this.validateEnvKeys([
            "RABBITMQ_URL",
            "RABBITMQ_EXCHANGE",
            "RABBITMQ_QUEUE_MESSAGES",
            "RABBITMQ_QUEUE_BATCHES",
        ]);
        return {
            url: process.env.RABBITMQ_URL,
            exchange: process.env.RABBITMQ_EXCHANGE,
            queues: {
                messages: process.env.RABBITMQ_QUEUE_MESSAGES,
                messageBatches: process.env.RABBITMQ_QUEUE_BATCHES,
                deadLetter: process.env.RABBITMQ_QUEUE_DLQ || constants_1.DEFAULT_RABBIT_MQ_DLQ,
            },
            retryAttempts: parseFloat(process.env.RABBITMQ_RETRY_ATTEMPTS || "0") || constants_1.DEFAULT_RABBIT_MQ_RETRY_ATTEMPTS,
            retryDelay: parseFloat(process.env.RABBITMQ_RETRY_DELAY || "0") || constants_1.DEFAULT_RABBIT_MQ_RETRY_DELAY,
        };
    }
    getQdrantConfig() {
        this.validateEnvKeys([
            "OPENAI_API_EMBEDDING_KEY",
            "QDRANT_URL",
            "QDRANT_API_KEY",
        ]);
        return {
            openaiApiKey: process.env.OPENAI_API_EMBEDDING_KEY,
            qdrantUrl: process.env.QDRANT_URL,
            qdrantApiKey: process.env.QDRANT_API_KEY,
            embeddingModel: process.env.QDRANT_EMBEDDING_MODEL || constants_1.DEFAULT_EMBEDDING_MODEL,
            collectionName: process.env.QDRANT_COLLECTION_NAME || constants_1.DEFAULT_QDRANT_COLLECTION_NAME
        };
    }
    getAiConfigPath() {
        return process.env.AI_CONFIG_PATH || constants_1.DEFAULT_AI_PATH;
    }
    validateEnvKeys(keys) {
        const missing = keys.filter((key) => !process.env[key]);
        if (missing.length > 0) {
            missing.forEach((key) => this.logger.error(`Обязательная переменная окружения ${key} не установлена`));
            process.exit(1);
        }
    }
}
exports.EnvConfigManager = EnvConfigManager;
