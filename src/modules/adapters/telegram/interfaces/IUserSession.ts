export interface IUserSession {
    userId: string;
    platform: string;
    userName?: string;
    isAIMode: boolean;
    lastActivity: Date;
    messageCount: number;
}