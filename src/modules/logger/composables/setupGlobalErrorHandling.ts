import {appLogger} from "@/modules/logger/appLogger";

export function setupGlobalErrorHandling(): void {
    process.on('uncaughtException', (error: Error) => {
        appLogger.error('Необработанное исключение uncaughtException', error, {
            pid: process.pid
        });

        setTimeout(() => {
            process.exit(1);
        }, 1000);
    });

    process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
        appLogger.error('Необработанное исключение unhandledRejection', {
                message: reason?.toString(),
                name: promise.toString(),
            },
            {
                pid: process.pid
            });
        setTimeout(() => {
            process.exit(1);
        }, 1000);
    });

    ['SIGTERM', 'SIGINT'].forEach(signal => {
        process.on(signal, () => {
            appLogger.info(`Received ${signal}, starting graceful shutdown`);
            process.exit(0);
        });
    });
}