import {Logger} from "@/modules/logger/Logger";
import {IAdminService} from "@/modules/adapters/interfaces/IAdminService";
import {ILoggerConfig} from "@/modules/logger/interfaces/ILoggerConfig";
import {ILogContext} from "@/modules/logger/interfaces/ILogContext";
import {IErrorLogData} from "@/modules/adapters/telegram/TelegramAdminService";

export class LoggerAdminNotifier extends Logger {
    private adminService: IAdminService;

    constructor(
        config: ILoggerConfig,
        private adminServiceGetter: () => IAdminService
    ) {
        super(config);

    }

    error(message: string, error?: Error, context: ILogContext = {}): void {
        super.error(message, error, context);

        const adminService = this.getAdminService()
        if (adminService) {
            const errorData: IErrorLogData = {
                message,
                error,
                context,
                service: this.config.service,
                userId: context.userId as string,
                platform: context.platform as string
            };

            adminService.logError(errorData).catch(telegramError => {
                //console.error чтобы не было рекурсии
                console.error('Telegram error notification failed:', telegramError);
            });
        }
    }

    private getAdminService(): IAdminService | null {

        if (!this.adminService) {
            const adminService = this.adminServiceGetter();
            if (!adminService) {
                return null
            }
            this.adminService = adminService
        }
        return this.adminService;
    }

}