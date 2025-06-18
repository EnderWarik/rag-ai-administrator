import {IMessage} from "@/modules/adapters/interfaces/IMessage";

export interface IMessageBuffer {
    addMessage(userId: string, message: IMessage): void;

    getMessages(userId: string): IMessage[];

    clearMessages(userId: string): void;

    isBufferEnabled(): boolean;

    getBufferTimeout(): number;
}