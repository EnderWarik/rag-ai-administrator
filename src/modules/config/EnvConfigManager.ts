import {ITelegramAdminConfig} from "@/modules/adapters/telegram/interfaces/ITelegramAdminConfig";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {Logger} from "@/modules/logger/Logger";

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