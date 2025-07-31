"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OpenAIModel = void 0;
const openai_1 = require("@langchain/openai");
class OpenAIModel {
    constructor(apiKey, config) {
        this.name = "OpenAIService";
        this.llm = new openai_1.ChatOpenAI({
            openAIApiKey: apiKey,
            model: config.model.name,
            temperature: config.model.temperature,
            maxTokens: config.model.maxTokens,
            streaming: false,
        });
    }
    getModel() {
        return this.llm;
    }
}
exports.OpenAIModel = OpenAIModel;
