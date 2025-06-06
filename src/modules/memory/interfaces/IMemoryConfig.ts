export interface IMemoryConfig {
    shortTerm: {
        maxMessages: number;
        summaryTrigger: number;
        dbPath: string;
    };
    longTerm: {
        enabled: boolean;
        vectorDbUrl?: string;
        vectorDbApiKey?: string;
        embeddingModel: string;
        maxMemories: number;
        extractionTrigger: number;
    };
    summary: {
        enabled: boolean;
        maxLength: number;
        model: string;
    };
}