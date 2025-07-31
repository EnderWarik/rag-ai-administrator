"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AIProviderFactory = exports.AIProviderEnum = void 0;
const OpenAIModel_1 = require("../../modules/ai/OpenAIModel");
const ClaudeModel_1 = require("../../modules/ai/ClaudeModel");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
var AIProviderEnum;
(function (AIProviderEnum) {
    AIProviderEnum["OPENAI"] = "openai";
    AIProviderEnum["CLAUDE"] = "claude";
    AIProviderEnum["ANTHROPIC"] = "anthropic";
})(AIProviderEnum || (exports.AIProviderEnum = AIProviderEnum = {}));
class AIProviderFactory {
    constructor() {
        this.logger = LoggerFactory_1.LoggerFactory.create("AIProviderFactory");
    }
    /**
     * Создает экземпляр AI модели на основе провайдера из конфига
     */
    createModel(provider, key, aiConfig) {
        const normalizedProvider = provider.toLowerCase();
        this.logger.info(`Создание AI модели для провайдера: ${normalizedProvider}`);
        switch (normalizedProvider) {
            case AIProviderEnum.OPENAI:
                return this.createOpenAIModel(key, aiConfig);
            case AIProviderEnum.CLAUDE:
            case AIProviderEnum.ANTHROPIC:
                return this.createClaudeModel(key, aiConfig);
            default:
                this.logger.error(`Неподдерживаемый провайдер: ${provider}`);
                throw new Error(`Неподдерживаемый AI провайдер: ${provider}. Доступные: ${Object.values(AIProviderEnum).join(', ')}`);
        }
    }
    getAvailableProviders() {
        return Object.values(AIProviderEnum);
    }
    isProviderSupported(provider) {
        return Object.values(AIProviderEnum).includes(provider.toLowerCase());
    }
    createOpenAIModel(key, aiConfig) {
        this.logger.debug("Создание OpenAI модели", {
            model: aiConfig.model.name,
            temperature: aiConfig.model.temperature,
            maxTokens: aiConfig.model.maxTokens
        });
        return new OpenAIModel_1.OpenAIModel(key, aiConfig);
    }
    createClaudeModel(key, aiConfig) {
        this.logger.debug("Создание Claude модели", {
            model: aiConfig.model.name,
            temperature: aiConfig.model.temperature,
            maxTokens: aiConfig.model.maxTokens
        });
        return new ClaudeModel_1.ClaudeModel(key, aiConfig);
    }
}
exports.AIProviderFactory = AIProviderFactory;
