import {IAIModel} from "@/modules/ai/interfaces/IAIModel";
import {OpenAIModel} from "@/modules/ai/OpenAIModel";
import {ClaudeModel} from "@/modules/ai/ClaudeModel";
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {Logger} from "@/modules/logger/Logger";

export enum AIProviderEnum {
    OPENAI = "openai",
    CLAUDE = "claude",
    ANTHROPIC = "anthropic"
}

export class AIProviderFactory {
    private logger: Logger = LoggerFactory.create("AIProviderFactory");

    /**
     * Создает экземпляр AI модели на основе провайдера из конфига
     */
    createModel(provider: string, key: string, aiConfig: IAIConfig): IAIModel {
        const normalizedProvider = provider.toLowerCase() as AIProviderEnum;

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

    getAvailableProviders(): AIProviderEnum[] {
        return Object.values(AIProviderEnum);
    }

    isProviderSupported(provider: string): boolean {
        return Object.values(AIProviderEnum).includes(provider.toLowerCase() as AIProviderEnum);
    }

    private createOpenAIModel(key: string, aiConfig: IAIConfig): OpenAIModel {
        this.logger.debug("Создание OpenAI модели", {
            model: aiConfig.model.name,
            temperature: aiConfig.model.temperature,
            maxTokens: aiConfig.model.maxTokens
        });

        return new OpenAIModel(key, aiConfig);
    }

    private createClaudeModel(key: string, aiConfig: IAIConfig): ClaudeModel {
        this.logger.debug("Создание Claude модели", {
            model: aiConfig.model.name,
            temperature: aiConfig.model.temperature,
            maxTokens: aiConfig.model.maxTokens
        });

        return new ClaudeModel(key, aiConfig);
    }

}