"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClaudeModel = void 0;
const anthropic_1 = require("@langchain/anthropic");
class ClaudeModel {
    constructor(apiKey, config) {
        this.name = "ClaudeService";
        this.llm = new anthropic_1.ChatAnthropic({
            apiKey: apiKey,
            model: config.model.name,
            temperature: config.model.temperature,
            streaming: false,
        });
    }
    getModel() {
        return this.llm;
    }
}
exports.ClaudeModel = ClaudeModel;
