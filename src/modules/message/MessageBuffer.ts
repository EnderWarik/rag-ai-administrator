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
        this.logger.debug("получено сообщение", message.type);

        if (!this.isBufferEnabled()) {
            this.messageProcessor.processMessage(message);
            return;
        }

        const userBuf = this.buffer.get(userId) ?? [];
        userBuf.push(message);
        this.buffer.set(userId, userBuf);

        if (!this.timers.has(userId)) {
            this.startBatchTimer(userId);
        }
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

    private startBatchTimer(userId: string): void {
        const timeout = this.getBufferTimeout();
        const timer = setTimeout(() => {
            const msgs = this.getMessages(userId);
            if (msgs.length > 0) {
                this.messageProcessor.processMessageBatch(msgs);
            }
            this.clearMessages(userId);
        }, timeout);

        this.timers.set(userId, timer);
    }

    private clearTimer(userId: string): void {
        const existing = this.timers.get(userId);
        if (existing) {
            clearTimeout(existing);
            this.timers.delete(userId);
        }
    }
}