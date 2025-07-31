"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Logger = void 0;
const LogLevelEnum_1 = require("../../modules/logger/enums/LogLevelEnum");
class Logger {
    constructor(config) {
        this.colors = {
            reset: '\x1b[0m',
            red: '\x1b[31m',
            yellow: '\x1b[33m',
            blue: '\x1b[34m',
            green: '\x1b[32m',
            gray: '\x1b[90m',
        };
        this.config = Object.assign({ enableColors: !this.isProduction() }, config);
    }
    error(message, error, context = {}) {
        this.log(LogLevelEnum_1.LogLevelEnum.ERROR, message, context, error);
    }
    warn(message, context = {}) {
        this.log(LogLevelEnum_1.LogLevelEnum.WARN, message, context);
    }
    info(message, context = {}) {
        this.log(LogLevelEnum_1.LogLevelEnum.INFO, message, context);
    }
    debug(message, context = {}) {
        this.log(LogLevelEnum_1.LogLevelEnum.DEBUG, message, context);
    }
    time(label) {
        const start = Date.now();
        return () => {
            const duration = Date.now() - start;
            this.info(`Timer completed`, { label, duration: `${duration}ms` });
        };
    }
    isProduction() {
        return process.env.NODE_ENV === 'production';
    }
    getTimestamp() {
        return new Date().toISOString();
    }
    colorize(text, color) {
        if (!this.config.enableColors) {
            return text;
        }
        return `${color}${text}${this.colors.reset}`;
    }
    getLevelLabel(level) {
        switch (level) {
            case LogLevelEnum_1.LogLevelEnum.ERROR:
                return this.colorize('ERROR', this.colors.red);
            case LogLevelEnum_1.LogLevelEnum.WARN:
                return this.colorize('WARN ', this.colors.yellow);
            case LogLevelEnum_1.LogLevelEnum.INFO:
                return this.colorize('INFO ', this.colors.blue);
            case LogLevelEnum_1.LogLevelEnum.DEBUG:
                return this.colorize('DEBUG', this.colors.gray);
            default:
                return 'UNKNOWN';
        }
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
    log(level, message, context = {}, error) {
        if (level > this.config.level) {
            return;
        }
        const logEntry = Object.assign({ timeSend: this.getTimestamp(), level: LogLevelEnum_1.LogLevelEnum[level], service: this.config.service, message }, context);
        if (error) {
            logEntry.error = {
                name: error.name,
                message: error.message,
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
        const timeSend = this.colorize(logEntry.timeSend, this.colors.gray);
        const service = this.colorize(`[${this.config.service}]`, this.colors.green);
        let logLine = `${timeSend} ${levelLabel} ${service} ${message}`;
        const contextKeys = Object.keys(context);
        if (contextKeys.length > 0) {
            const contextJson = JSON.stringify(context, null, 2);
            logLine += ` | ${this.colorize(contextJson, this.colors.gray)}`;
        }
        const output = level === LogLevelEnum_1.LogLevelEnum.ERROR ? console.error : console.log;
        output(logLine);
        if (error) {
            const errorMessage = this.colorize(`  Error: ${logEntry.error.message}`, this.colors.red);
            output(errorMessage);
            if (error.stack) {
                const stackLines = error.stack.split('\n').slice(1);
                stackLines.forEach(line => {
                    output(this.colorize(`    ${line}`, this.colors.red));
                });
            }
        }
        //
        // if (this.config.environment === 'production') {
        //     output(JSON.stringify(logEntry));
        // }
    }
}
exports.Logger = Logger;
