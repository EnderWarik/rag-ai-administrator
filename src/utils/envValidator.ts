import {appLogger} from "@/modules/logger/appLogger";

export function validateEnvKeys(keys: string[]): void {
    const missing = keys.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        missing.forEach((key) =>
            appLogger.error(`Обязательная переменная окружения ${key} не установлена`)
        );
        process.exit(1);
    }
}