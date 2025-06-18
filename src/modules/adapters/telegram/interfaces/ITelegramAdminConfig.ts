export interface ITelegramAdminConfig {
    botToken: string;
    adminGroupChatId: string;
    qrCodeTopicId?: number;
    operatorNotificationHelpUserTopicId?: number;
    adminUserIds?: string[];
    errorTopicId?: number;
    telegramStatsTopicId?: number | null
    qrCodeSettings?: {
        width?: number;
        margin?: number;
        color?: {
            dark?: string;
            light?: string;
        };
    };
}