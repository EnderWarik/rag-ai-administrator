import {Logger} from "@/modules/logger/Logger";
import {IAdminService} from "@/modules/adapters/interfaces/IAdminService";
import {ILoggerConfig} from "@/modules/logger/interfaces/ILoggerConfig";
import {ILogContext} from "@/modules/logger/interfaces/ILogContext";
import {IErrorLogData} from "@/modules/adapters/telegram/TelegramAdminService";

export class LoggerAdminNotifier extends Logger {
    private adminService?: IAdminService;

    constructor(
        config: ILoggerConfig,
        adminService?: IAdminService
    ) {
        super(config);
        this.adminService = adminService;
    }

    error(message: string, error?: Error, context: ILogContext = {}): void {
        super.error(message, error, context);

        if (this.adminService) {
            const errorData: IErrorLogData = {
                message,
                error,
                context,
                service: this.config.service,
                userId: context.userId as string,
                platform: context.platform as string
            };

            this.adminService.logError(errorData).catch(telegramError => {
                //чтобы не было рекурсии
                console.error('Telegram error notification failed:', telegramError);
            });
        }
    }
}