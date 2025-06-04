import {IAIResponse} from "@/modules/ai/interfaces/IAIResponse";
import {IAIModel} from "@/modules/ai/interfaces/IAIModel";
import {ChatOpenAI} from "@langchain/openai";
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {BaseChatModel} from "@langchain/core/dist/language_models/chat_models";

export class OpenAIModel implements IAIModel {
    public name = "OpenAIService";
    private llm: ChatOpenAI;

    constructor(apiKey: string, config: IAIConfig) {
        this.llm = new ChatOpenAI({
            openAIApiKey: apiKey,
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