import {IAIModel} from "@/modules/ai/interfaces/IAIModel";
import {ChatAnthropic} from "@langchain/anthropic";
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {BaseChatModel} from "@langchain/core/dist/language_models/chat_models";

export class ClaudeModel implements IAIModel {
    public name = "ClaudeService";
    private llm: ChatAnthropic;

    constructor(apiKey: string, config: IAIConfig) {
        this.llm = new ChatAnthropic({
            anthropicApiKey: apiKey,
            model: config.model.name,
            temperature: config.model.temperature,
            maxTokens: config.model.maxTokens,
            streaming: false,
        })
    }

    getModel(): BaseChatModel {
        return this.llm;
    }
}