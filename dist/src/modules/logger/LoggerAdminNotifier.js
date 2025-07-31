"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoggerAdminNotifier = void 0;
const Logger_1 = require("../../modules/logger/Logger");
class LoggerAdminNotifier extends Logger_1.Logger {
    constructor(config, adminServiceGetter) {
        super(config);
        this.adminServiceGetter = adminServiceGetter;
    }
    error(message, error, context = {}) {
        super.error(message, error, context);
        const adminService = this.getAdminService();
        if (adminService) {
            const errorData = {
                message,
                error,
                context,
                service: this.config.service,
                userId: context.userId,
                platform: context.platform
            };
            adminService.logError(errorData).catch(telegramError => {
                //console.error чтобы не было рекурсии
                console.error('Telegram error notification failed:', telegramError);
            });
        }
    }
    getAdminService() {
        if (!this.adminService) {
            const adminService = this.adminServiceGetter();
            if (!adminService) {
                return null;
            }
            this.adminService = adminService;
        }
        return this.adminService;
    }
}
exports.LoggerAdminNotifier = LoggerAdminNotifier;
