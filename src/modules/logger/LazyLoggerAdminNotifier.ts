import {Logger} from "@/modules/logger/Logger";
import {IAdminService} from "@/modules/adapters/interfaces/IAdminService";
import {ILoggerConfig} from "@/modules/logger/interfaces/ILoggerConfig";
import {ILogContext} from "@/modules/logger/interfaces/ILogContext";
import {LoggerAdminNotifier} from "@/modules/logger/LoggerAdminNotifier";

export class LazyLoggerAdminNotifier extends Logger {
    private adminServiceGetter: () => IAdminService;
    private realLogger: LoggerAdminNotifier | null = null;

    constructor(config: ILoggerConfig, adminServiceGetter: () => IAdminService) {
        super(config);
        this.adminServiceGetter = adminServiceGetter;
    }

    error(message: string, error?: Error, context: ILogContext = {}): void {
        try {
            const realLogger = this.ensureRealLogger();
            realLogger.error(message, error, context);
        } catch {
            super.error(message, error, context);
        }
    }

    private ensureRealLogger(): LoggerAdminNotifier {
        if (!this.realLogger) {
            const adminService = this.adminServiceGetter();
            if (!adminService) {
                throw new Error('Admin service not initialized yet');
            }
            this.realLogger = new LoggerAdminNotifier(this.config, adminService);
        }
        return this.realLogger;
    }
}