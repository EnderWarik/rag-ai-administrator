"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageBuilder = void 0;
class MessageBuilder {
    constructor() {
        this.message = {};
    }
    setId(id) {
        this.message.id = id;
        return this;
    }
    setPlatform(platform) {
        this.message.platform = platform;
        return this;
    }
    setType(type) {
        this.message.type = type;
        return this;
    }
    setUserId(userId) {
        this.message.userId = userId;
        return this;
    }
    setChatId(chatId) {
        this.message.chatId = chatId;
        return this;
    }
    setContent(content) {
        this.message.content = content;
        return this;
    }
    setTimeSend(timeSend) {
        this.message.timeSend = timeSend;
        return this;
    }
    setMetadata(metadata) {
        this.message.metadata = metadata;
        return this;
    }
    addMetadata(key, value) {
        if (!this.message.metadata) {
            this.message.metadata = {};
        }
        this.message.metadata[key] = value;
        return this;
    }
    setTimestamp(timestamp) {
        this.message.timeSend = new Date(timestamp * 1000);
        return this;
    }
    build() {
        if (!this.message.id
            || !this.message.platform
            || !this.message.type
            || !this.message.userId
            || !this.message.chatId
            || this.message.content === undefined
            || !this.message.timeSend) {
            throw new Error('Missing required message fields');
        }
        return this.message;
    }
    reset() {
        this.message = {};
        return this;
    }
}
exports.MessageBuilder = MessageBuilder;
