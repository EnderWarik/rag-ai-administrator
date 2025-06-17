export interface IRabbitMQConfig {
    url: string;
    exchange: string;
    queues: {
        messages: string;
        messageBatches: string;
        deadLetter: string;
    };
    retryAttempts: number;
    retryDelay: number;
}