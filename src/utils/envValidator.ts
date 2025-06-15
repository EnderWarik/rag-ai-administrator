import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export function validateEnvKeys(keys: string[]): void {

    const logger = LoggerFactory.create("validateEnvKeys");
    const missing = keys.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        missing.forEach((key) =>
            logger.error(`Обязательная переменная окружения ${key} не установлена`)
        );
        process.exit(1);
    }
}
