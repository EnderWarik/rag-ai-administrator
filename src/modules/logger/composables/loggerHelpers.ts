import {appLogger} from "@/modules/logger/appLogger";
import {LogLevelEnum} from "@/modules/logger/enums/LogLevelEnum";
import {Logger} from "@/modules/logger/Logger";

export function loggerHelpers(): void {
    process.on('uncaughtException', (error: Error) => {
        appLogger.error('Uncaught Exception', {
            fatal: true,
            pid: process.pid
        }, error);

        setTimeout(() => {
            process.exit(1);
        }, 1000);
    });

    process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
        appLogger.error('Unhandled Promise Rejection', {
            reason: reason?.toString(),
            promise: promise.toString(),
            pid: process.pid
        });
    });

    ['SIGTERM', 'SIGINT'].forEach(signal => {
        process.on(signal, () => {
            appLogger.info(`Received ${signal}, starting graceful shutdown`);
            process.exit(0);
        });
    });
}

function getLogLevelFromEnv(): LogLevelEnum {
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

export function createLogger(service: string): Logger {
    const level = getLogLevelFromEnv();
    const environment = process.env.NODE_ENV || 'development';
    const version = process.env.APP_VERSION;

    return new Logger({
        service,
        level,
        environment,
        version,
    });
}

