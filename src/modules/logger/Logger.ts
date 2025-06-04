import {ILoggerConfig} from "@/modules/logger/interfaces/ILoggerConfig";
import {LogLevelEnum} from "@/modules/logger/enums/LogLevelEnum";
import {ILogContext} from "@/modules/logger/interfaces/ILogContext";

export class Logger {
    private config: ILoggerConfig;
    private readonly colors = {
        reset: '\x1b[0m',
        red: '\x1b[31m',
        yellow: '\x1b[33m',
        blue: '\x1b[34m',
        green: '\x1b[32m',
        gray: '\x1b[90m',
    };

    constructor(config: ILoggerConfig) {
        this.config = {
            enableColors: !this.isProduction(),
            ...config,
        };
    }

    private isProduction(): boolean {
        return process.env.NODE_ENV === 'production';
    }

    private getTimestamp(): string {
        return new Date().toISOString();
    }

    private colorize(text: string, color: string): string {
        if (!this.config.enableColors) {
            return text;
        }
        return `${color}${text}${this.colors.reset}`;
    }

    private getLevelLabel(level: LogLevelEnum): string {
        switch (level) {
            case LogLevelEnum.ERROR:
                return this.colorize('ERROR', this.colors.red);
            case LogLevelEnum.WARN:
                return this.colorize('WARN ', this.colors.yellow);
            case LogLevelEnum.INFO:
                return this.colorize('INFO ', this.colors.blue);
            case LogLevelEnum.DEBUG:
                return this.colorize('DEBUG', this.colors.gray);
            default:
                return 'UNKNOWN';
        }
    }


    private log(level: LogLevelEnum, message: string, context: ILogContext = {}, error?: Error ): void {
        if (level > this.config.level) {
            return;
        }

        const logEntry: ILogContext = {
            timestamp: this.getTimestamp(),
            level: LogLevelEnum[level],
            service: this.config.service,
            message,
            ...context,
        };

        if (error) {

            let msg = ""
            if (error.message && error.reason) {
                msg = `${error.message}/${error.reason}`;
            } else {
                msg = error.message || error.reason || "Неизвестная ошибка";
            }

            logEntry.error = {
                name: error.name,
                message: msg,
                stack: error.stack,
            };
        }

        if (this.config.version) {
            logEntry.version = this.config.version;
        }
        if (this.config.environment) {
            logEntry.environment = this.config.environment;
        }

        const levelLabel = this.getLevelLabel(level);
        const timestamp = this.colorize(logEntry.timestamp, this.colors.gray);
        const service = this.colorize(`[${this.config.service}]`, this.colors.green);

        let logLine = `${timestamp} ${levelLabel} ${service} ${message}`;

        const contextKeys = Object.keys(context);
        if (contextKeys.length > 0) {
            const contextStr = contextKeys
                .map(key => `${key}=${JSON.stringify(context[key])}`)
                .join(' ');
            logLine += ` | ${this.colorize(contextStr, this.colors.gray)}`;
        }

        const output = level === LogLevelEnum.ERROR ? console.error : console.log;
        output(logLine);

        if (error) {
            const errorMessage = this.colorize(`  Error: ${logEntry.error.message}`, this.colors.red);
            output(errorMessage);
        }

        if (this.config.environment === 'production') {
            output(JSON.stringify(logEntry));
        }

        if (error && error.stack) {
            const stackLines = error.stack.split('\n').slice(1); // Убираем первую строку (она дублирует message)
            stackLines.forEach(line => {
                output(this.colorize(`    ${line}`, this.colors.red));
            });
        }
    }

    error(message: string, error?: Error, context: ILogContext = {}): void {
        this.log(LogLevelEnum.ERROR, message, context, error);
    }

    warn(message: string, context: ILogContext = {}): void {
        this.log(LogLevelEnum.WARN, message, context);
    }

    info(message: string, context: ILogContext = {}): void {
        this.log(LogLevelEnum.INFO, message, context);
    }

    debug(message: string, context: ILogContext = {}): void {
        this.log(LogLevelEnum.DEBUG, message, context);
    }


    // child(context: ILogContext): Logger {
    //     const childLogger = new Logger(this.config);
    //     const originalLog = childLogger.log.bind(childLogger);
    //
    //     childLogger.log = (level: LogLevelEnum, message: string, logContext: ILogContext = {}, error?: Error) => {
    //         originalLog(level, message, { ...context, ...logContext }, error);
    //     };
    //
    //     return childLogger;
    // }

    time(label: string): () => void {
        const start = Date.now();
        return () => {
            const duration = Date.now() - start;
            this.info(`Timer completed`, { label, duration: `${duration}ms` });
        };
    }
}

