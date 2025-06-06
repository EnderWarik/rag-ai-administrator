export interface IShortTermMemory {
    saveConversation(userId: string, platform: string, messages: any[]): Promise<void>;

    getConversation(userId: string, platform: string, limit?: number): Promise<any[]>;

    getSummary(userId: string, platform: string): Promise<string | null>;

    updateSummary(userId: string, platform: string, summary: string): Promise<void>;

    clearOldMessages(userId: string, platform: string, keepLast: number): Promise<void>;
}