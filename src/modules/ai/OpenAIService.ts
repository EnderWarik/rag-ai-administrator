import {IAIResponse} from "@/modules/ai/interfaces/IAIResponse";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import { ChatOpenAI } from "@langchain/openai";

export class OpenAIService implements IAIService {
    private llm: ChatOpenAI;
    public name = "OpenAIService";

    constructor(apiKey: string) {
        this.llm = new ChatOpenAI({
            openAIApiKey: apiKey,
            model: "gpt-4o-mini",
            temperature: 0.0
        });
    }

    async sendTextPrompt(prompt: string): Promise<IAIResponse> {
        const res = await this.llm.invoke(prompt);
        return { text: res.text };
    }
}