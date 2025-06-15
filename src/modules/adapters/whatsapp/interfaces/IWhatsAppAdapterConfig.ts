import {IAdminService} from "@/modules/adapters/interfaces/IAdminService";

export interface IWhatsAppAdapterConfig {
    sessionPath?: string;
    qrCodeInTerminal?: boolean;
    allowedNumbers?: string[];
    puppeteerOptions?: any;
    retryAttempts?: number;
    retryDelay?: number;
    telegramAdmin: IAdminService;
}