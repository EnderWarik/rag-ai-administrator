import {appLogger} from "@/modules/logger/appLogger";

export function setupGlobalErrorHandling(): void {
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