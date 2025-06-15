import {IAdminService} from "@/modules/adapters/interfaces/IAdminService";
import {LoggerAdminNotifier} from "@/modules/logger/LoggerAdminNotifier";
import {Logger} from "@/modules/logger/Logger";
import {ILoggerConfig} from "@/modules/logger/interfaces/ILoggerConfig";
import {LogLevelEnum} from "@/modules/logger/enums/LogLevelEnum";
import {LazyLoggerAdminNotifier} from "@/modules/logger/LazyLoggerAdminNotifier";
import * as process from "node:process";

export class LoggerFactory {
    private static adminService: IAdminService | null = null;

    static setAdminService(adminService: IAdminService) {
        this.adminService = adminService;
    }

    static createWithAdminNotifier(serviceName: string) {

        const config = this.getConfig(serviceName);

        if (process.env.ADMIN_ERROR_NOTIFIER_ENABLE === "true") {

            if (!this.adminService) {
                return new LazyLoggerAdminNotifier(config, () => this.adminService!);
            }

            return new LoggerAdminNotifier(config, this.adminService);
        }

        return this.create(serviceName)
    }

    static create(serviceName: string): Logger {
        const config = this.getConfig(serviceName);
        return new Logger(config);
    }

    private static getConfig(serviceName: string): ILoggerConfig {
        const level = this.getLogLevelFromEnv();
        const environment = process.env.NODE_ENV || 'development';
        const version = process.env.APP_VERSION;

        return {
            level: level,
            service: serviceName, // Исправлено: передаем serviceName
            version: version,
            environment: environment,
            enableColors: true
        };
    }

    private static getLogLevelFromEnv(): LogLevelEnum {
        const envLevel = process.env.LOG_LEVEL?.toUpperCase();

        switch (envLevel) {
            case 'ERROR':
                return LogLevelEnum.ERROR;
            case 'WARN':
                return LogLevelEnum.WARN;
            case 'INFO':
                return LogLevelEnum.INFO;
            case 'DEBUG':
                return LogLevelEnum.DEBUG;
            default:
                return LogLevelEnum.INFO;
        }
    }
}