export interface IInstructionConfig {
    systemRole?: string;
    systemPrompt?: string;
    contextWindow?: number;
    responseFormat?: ResponseType;
    customInstructions?: string[];
}

export type ResponseType = 'text' | 'json' | 'markdown';