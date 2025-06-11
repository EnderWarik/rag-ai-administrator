import {appLogger} from "@/modules/logger/appLogger";
import MessageManager from "@/modules/lang-graph/MessageManager";

export class ErrorHandler {

    messageManager: MessageManager | null = null;

    setManager(messageManager: MessageManager) {
        this.messageManager = messageManager
    }

    setupGlobalErrorHandling(): void {
        process.on('uncaughtException', (error: Error) => {
            appLogger.error('Необработанное исключение uncaughtException', error, {
                pid: process.pid
            });

            this.messageManager?.stopAll()
            setTimeout(() => {
                process.exit(1);
            }, 3000);
        });

        process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
            appLogger.error('Необработанное исключение unhandledRejection', {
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
                appLogger.info(`Received ${signal}, starting graceful shutdown`);
                console.log(this.messageManager)
                this.messageManager?.stopAll()
                setTimeout(() => {
                    process.exit(0);
                }, 3000);
            });
        });
    }
}
