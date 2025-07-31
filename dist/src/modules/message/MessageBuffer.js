"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageBuffer = void 0;
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class MessageBuffer {
    constructor(config, messageProcessor, logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name)) {
        this.config = config;
        this.messageProcessor = messageProcessor;
        this.logger = logger;
        this.buffer = new Map();
        this.timers = new Map();
    }
    addMessage(userId, message) {
        var _a;
        if (!this.isBufferEnabled()) {
            this.messageProcessor.processMessage(message);
            return;
        }
        const userBuf = (_a = this.buffer.get(userId)) !== null && _a !== void 0 ? _a : [];
        userBuf.push(message);
        this.buffer.set(userId, userBuf);
        if (!this.timers.has(userId)) {
            this.startBatchTimer(userId);
        }
    }
    getMessages(userId) {
        return this.buffer.get(userId) || [];
    }
    clearMessages(userId) {
        this.buffer.delete(userId);
        this.clearTimer(userId);
    }
    isBufferEnabled() {
        return this.config.messageBufferEnabled;
    }
    getBufferTimeout() {
        return this.config.messageBufferTimeout;
    }
    startBatchTimer(userId) {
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
    clearTimer(userId) {
        const existing = this.timers.get(userId);
        if (existing) {
            clearTimeout(existing);
            this.timers.delete(userId);
        }
    }
}
exports.MessageBuffer = MessageBuffer;
