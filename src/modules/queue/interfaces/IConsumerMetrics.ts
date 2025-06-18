export interface IConsumerMetrics {
    consumerId: string;
    messagesProcessed: number;
    averageProcessingTime: number;
    lastActivityTime: Date;
    errors: number;
    isActive: boolean;
}