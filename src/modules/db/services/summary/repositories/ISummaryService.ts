export interface ISummaryService {

    getSummary(
        userId: string,
        platform: string
    ): Promise<string | null>;

    updateSummary(
        userId: string,
        platform: string,
        summary: string,
        messageCount: number
    ): Promise<void>;
}