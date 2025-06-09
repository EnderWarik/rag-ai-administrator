export interface ILongTermConfig {
    enabled: boolean;
    vectorDbUrl: string;
    vectorDbApiKey: string;
    embeddingModel: string;
    maxMemories: number;
    extractionTrigger: number;
}
