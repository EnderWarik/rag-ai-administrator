"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AIProcessor = void 0;
const traceable_1 = require("langsmith/traceable");
const process = __importStar(require("node:process"));
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
const messages_1 = require("@langchain/core/messages");
class AIProcessor {
    constructor(graphPromise) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.graphPromise = graphPromise;
    }
    processMessage(message, userId) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.graphPromise) {
                throw new Error('AI сервис не инициализирован');
            }
            try {
                const app = yield this.graphPromise;
                const humanMessage = new messages_1.HumanMessage({
                    content: message.content,
                });
                const config = {
                    configurable: {
                        thread_id: message.userId,
                    },
                };
                this.logger.debug("Запуск графа обработки", {
                    userId,
                    messageLength: message.content.length,
                    platform: message.platform
                });
                const result = yield app.invoke({
                    currentHumanMessage: humanMessage,
                    userId: userId,
                    platform: message.platform
                }, config);
                const responseMessages = result.messages;
                if (responseMessages && responseMessages.length > 0) {
                    const lastMessage = responseMessages[responseMessages.length - 1];
                    if (lastMessage instanceof messages_1.AIMessage) {
                        const responseText = lastMessage.content;
                        this.logger.debug("Ответ AI получен", {
                            userId,
                            responseLength: responseText.length,
                            hasMemoryContext: !!result.memoryContext,
                            hasSummary: !!result.summary
                        });
                        return responseText;
                    }
                }
                throw new Error('AI не вернул корректный ответ');
            }
            catch (error) {
                this.logger.error("Ошибка при обращении к AI сервису", error, {
                    userId,
                    messageContent: message.content.substring(0, 100) + '...'
                });
                throw error;
            }
        });
    }
    createTraceableProcessor(message) {
        return (0, traceable_1.traceable)((message, userId) => __awaiter(this, void 0, void 0, function* () {
            return yield this.processMessage(message, userId);
        }), {
            name: "ai_processor_invoke",
            project_name: process.env.LANGSMITH_PROJECT,
            tags: [
                "ai_processor",
                "langgraph",
                "memory",
                message.platform,
                `user-${message.userId}`,
                message.content.length > 100 ? "long-message" : "short-message",
            ],
            metadata: {
                thread_id: message.userId,
                user_id: message.userId,
                platform: message.platform,
                chat_id: message.chatId,
                message_length: message.content.length,
                word_count: message.content.split(" ").length,
                has_question: message.content.includes("?"),
                timeSend: new Date().toISOString(),
                service: "ai_processor",
                version: "1.0.0",
            }
        });
    }
    isReady() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const app = yield this.graphPromise;
                return !!app;
            }
            catch (error) {
                this.logger.warn("AI сервис не готов", error);
                return false;
            }
        });
    }
    getStatus() {
        return {
            isReady: !!this.graphPromise,
            hasGraph: !!this.graphPromise
        };
    }
}
exports.AIProcessor = AIProcessor;
