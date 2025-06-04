import {LogLevelEnum} from "@/modules/logger/enums/LogLevelEnum";
import {Logger} from "@/modules/logger/Logger";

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

