import MessageManager from "@/modules/lang-graph/MessageManager";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {Logger} from "@/modules/logger/Logger";

export class ErrorHandler {

    messageManager: MessageManager | null = null;
    private logger: Logger

    constructor() {
        this.logger = LoggerFactory.createWithAdminNotifier("ErrorHandler");
    }

    setManager(messageManager: MessageManager) {
        this.messageManager = messageManager
    }

    setupGlobalErrorHandling(): void {
        process.on('uncaughtException', (error: Error) => {
            this.logger.error('Необработанное исключение uncaughtException', error, {
                pid: process.pid
            });

            this.messageManager?.stopAll()
            setTimeout(() => {
                process.exit(1);
            }, 3000);
        });

        process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
            this.logger.error('Необработанное исключение unhandledRejection', {
                    message: reason?.toString(),
                    name: promise.toString(),
                },
                {
                    pid: process.pid
                });

            this.messageManager?.stopAll()
            setTimeout(() => {
                process.exit(1);
            }, 3000);
        });

        ['SIGTERM', 'SIGINT'].forEach(signal => {
            process.on(signal, () => {
                this.logger.info(`Received ${signal}, starting graceful shutdown`);
                this.messageManager?.stopAll()
                setTimeout(() => {
                    process.exit(0);
                }, 3000);
            });
        });
    }
}
