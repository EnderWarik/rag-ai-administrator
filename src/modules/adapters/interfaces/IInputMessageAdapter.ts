import {IMessage} from "./IMessage";
import {Logger} from "@/modules/logger/Logger";

export interface IInputMessageAdapter {
    platform: string;
    logger: Logger;

    start(): Promise<void>;

    stop(): Promise<void>;

    sendMessage(userId: string, content: string, options?: any): Promise<void>;

    onMessage(handler: (message: IMessage) => Promise<void>): void;

    onQRCode?(handler: (qr: string) => void): void;
}