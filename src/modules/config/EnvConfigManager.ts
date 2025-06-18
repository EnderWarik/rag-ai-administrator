import {ITelegramAdminConfig} from "@/modules/adapters/telegram/interfaces/ITelegramAdminConfig";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {Logger} from "@/modules/logger/Logger";
import {
    DEFAULT_AI_PATH,
    DEFAULT_MESSAGE_QUEUE_BUFFER_TIMEOUT,
    DEFAULT_RABBIT_MQ_DLQ,
    DEFAULT_RABBIT_MQ_RETRY_ATTEMPTS,
    DEFAULT_RABBIT_MQ_RETRY_DELAY
} from "@/modules/config/constants";
import {IRabbitMQConfig} from "@/modules/messageQueue/interfaces/IRabbitMQConfig";
import * as process from "node:process";
import {IMessageBufferConfig} from "@/modules/message/interfaces/IMessageBufferConfig";
import {IWhatsAppAdapterConfig} from "@/modules/adapters/whatsapp/interfaces/IWhatsAppAdapterConfig";

export class EnvConfigManager {

    private logger: Logger;

    constructor() {
        this.logger = LoggerFactory.create(this.constructor.name);
    }

    getTelegramAdminConfig(): ITelegramAdminConfig {
        this.validateEnvKeys([
            "TELEGRAM_ADMIN_BOT_TOKEN",
            "TELEGRAM_ADMIN_GROUP_ID",
            "TELEGRAM_QR_TOPIC_ID",
            "TELEGRAM_ERROR_TOPIC_ID",
            "TELEGRAM_OPERATOR_NOTIFICATION_HELP_USER_TOPIC_ID"
        ])
        return {
            botToken: process.env.TELEGRAM_ADMIN_BOT_TOKEN!,
            adminGroupChatId: process.env.TELEGRAM_ADMIN_GROUP_ID!,
            qrCodeTopicId: parseInt(process.env.TELEGRAM_QR_TOPIC_ID!),
            errorTopicId: parseInt(process.env.TELEGRAM_ERROR_TOPIC_ID!),
            operatorNotificationHelpUserTopicId: parseInt(process.env.TELEGRAM_OPERATOR_NOTIFICATION_HELP_USER_TOPIC_ID!),

        };
    }

    getMessageBufferConfig(): IMessageBufferConfig {
        return {
            messageBufferEnabled: process.env.MESSAGE_BUFFER_ENABLED === 'true',
            messageBufferTimeout: parseInt(process.env.MESSAGE_BUFFER_TIMEOUT || '0') || DEFAULT_MESSAGE_QUEUE_BUFFER_TIMEOUT
        }
    }

    getWhatsAppAdapterConfig(): IWhatsAppAdapterConfig {
        return {
            sessionPath: './whatsapp-session',
            qrCodeInTerminal: true,
            allowedNumbers: [],
        }
    }

    getTelegramBotToken(): string {
        this.validateEnvKeys(["TELEGRAM_BOT_TOKEN"])
        return process.env.TELEGRAM_BOT_TOKEN!
    }

    getRabbitMQConfig(): IRabbitMQConfig {
        this.validateEnvKeys([
            "RABBITMQ_URL",
            "RABBITMQ_EXCHANGE",
            "RABBITMQ_QUEUE_MESSAGES",
            "RABBITMQ_QUEUE_BATCHES",
            "TELEGRAM_OPERATOR_NOTIFICATION_HELP_USER_TOPIC_ID"
        ])

        return {
            url: process.env.RABBITMQ_URL!,
            exchange: process.env.RABBITMQ_EXCHANGE!,
            queues: {
                messages: process.env.RABBITMQ_QUEUE_MESSAGES!,
                messageBatches: process.env.RABBITMQ_QUEUE_BATCHES!,
                deadLetter: process.env.RABBITMQ_QUEUE_DLQ || DEFAULT_RABBIT_MQ_DLQ,
            },
            retryAttempts: parseFloat(process.env.RABBITMQ_RETRY_ATTEMPTS || "0") || DEFAULT_RABBIT_MQ_RETRY_ATTEMPTS,
            retryDelay: parseFloat(process.env.RABBITMQ_RETRY_DELAY || "0") || DEFAULT_RABBIT_MQ_RETRY_DELAY,
        }
    }

    getAiConfigPath(): string {
        return process.env.AI_CONFIG_PATH || DEFAULT_AI_PATH
    }

    validateEnvKeys(keys: string[]): void {
        const missing = keys.filter((key) => !process.env[key]);
        if (missing.length > 0) {
            missing.forEach((key) =>
                this.logger.error(`Обязательная переменная окружения ${key} не установлена`)
            );
            process.exit(1);
        }
    }
}