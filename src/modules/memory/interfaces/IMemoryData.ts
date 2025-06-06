export interface IMemoryData {
    id?: string;
    userId: string;
    platform: string;
    content: string;
    extractedAt: Date;
    embedding?: number[];
    metadata?: Record<string, any>;
}
