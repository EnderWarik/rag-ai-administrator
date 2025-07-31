"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ErrorHandler = void 0;
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class ErrorHandler {
    constructor() {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    setupGlobalErrorHandling() {
        process.on('uncaughtException', (error) => {
            this.logger.error('Необработанное исключение uncaughtException', error, {
                pid: process.pid
            });
            // this.messageManager?.stopAll()
            setTimeout(() => {
                process.exit(1);
            }, 3000);
        });
        process.on('unhandledRejection', (reason, promise) => {
            this.logger.error('Необработанное исключение unhandledRejection', {
                message: reason === null || reason === void 0 ? void 0 : reason.toString(),
                name: promise.toString(),
            }, {
                pid: process.pid
            });
            // this.messageManager?.stopAll()
            setTimeout(() => {
                process.exit(1);
            }, 3000);
        });
        ['SIGTERM', 'SIGINT'].forEach(signal => {
            process.on(signal, () => {
                this.logger.info(`Received ${signal}, starting graceful shutdown`);
                // this.messageManager?.stopAll()
                setTimeout(() => {
                    process.exit(0);
                }, 3000);
            });
        });
    }
}
exports.ErrorHandler = ErrorHandler;
