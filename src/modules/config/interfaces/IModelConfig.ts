export interface IModelConfig {
    provider: IModelProviderType | string;
    name: string;
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    frequencyPenalty?: number;
    presencePenalty?: number;
    stopSequences?: string[];
    apiKey?: string;
}

export type IModelProviderType = 'openai' | 'anthropic' | 'google'