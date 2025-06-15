export interface ITelegramAdminConfig {
    botToken: string;
    adminGroupChatId: string;
    qrCodeTopicId?: number;
    adminUserIds?: string[];
    errorTopicId?: number;
    qrCodeSettings?: {
        width?: number;
        margin?: number;
        color?: {
            dark?: string;
            light?: string;
        };
    };
}