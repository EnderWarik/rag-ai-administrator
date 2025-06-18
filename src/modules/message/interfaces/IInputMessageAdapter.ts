import {Logger} from "@/modules/logger/Logger";

export interface IInputMessageAdapter {
    platform: string;
    logger: Logger;

    start(): Promise<void>;

    stop(): Promise<void>;

    sendMessage(chatId: string, content: string, options?: any): Promise<void>;

    onQRCode?(handler: (qr: string) => void): void;
}