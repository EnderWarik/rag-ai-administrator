import {TelegramAdminService} from "@/modules/adapters/telegram/TelegramAdminService";

export interface IWhatsAppAdapterConfig {
    sessionPath?: string;
    qrCodeInTerminal?: boolean;
    allowedNumbers?: string[];
    puppeteerOptions?: any;
    retryAttempts?: number;
    retryDelay?: number;
    telegramAdmin?: TelegramAdminService;
}