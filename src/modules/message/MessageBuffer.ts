import {IMessageBuffer} from "@/modules/message/interfaces/IMessageBuffer";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {IMessageProcessor} from "@/modules/message/interfaces/IMessageProcessor";
import {IMessageBufferConfig} from "@/modules/message/interfaces/IMessageBufferConfig";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class MessageBuffer implements IMessageBuffer {
    private buffer: Map<string, IMessage[]> = new Map();
    private timers: Map<string, NodeJS.Timeout> = new Map();

    constructor(
        private config: IMessageBufferConfig,
        private messageProcessor: IMessageProcessor,
        private logger = LoggerFactory.create(this.constructor.name)
    ) {
    }

    addMessage(userId: string, message: IMessage): void {
        this.logger.debug("получено сообщение", message.type)
        if (!this.isBufferEnabled()) {
            this.messageProcessor.processMessage(message);
            return;
        }

        if (!this.buffer.has(userId)) {
            this.buffer.set(userId, []);
        }

        this.buffer.get(userId)!.push(message);
        this.resetTimer(userId);
    }

    getMessages(userId: string): IMessage[] {
        return this.buffer.get(userId) || [];
    }

    clearMessages(userId: string): void {
        this.buffer.delete(userId);
        this.clearTimer(userId);
    }

    isBufferEnabled(): boolean {
        return this.config.messageBufferEnabled;
    }

    getBufferTimeout(): number {
        return this.config.messageBufferTimeout;
    }

    private resetTimer(userId: string): void {
        this.clearTimer(userId);

        const timer = setTimeout(() => {
            const messages = this.getMessages(userId);
            if (messages.length > 0) {
                this.messageProcessor.processMessageBatch(messages);
                this.clearMessages(userId);
            }
        }, this.getBufferTimeout());

        this.timers.set(userId, timer);
    }

    private clearTimer(userId: string): void {
        const existingTimer = this.timers.get(userId);
        if (existingTimer) {
            clearTimeout(existingTimer);
            this.timers.delete(userId);
        }
    }
}
