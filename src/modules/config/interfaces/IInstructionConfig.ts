export interface IInstructionConfig {
    role?: string;
    contextWindow?: number;
    responseFormat?: ResponseType;
    customInstructions?: string[];
}

export type ResponseType = 'text' | 'json' | 'markdown';