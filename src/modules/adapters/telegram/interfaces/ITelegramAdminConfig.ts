export interface ITelegramAdminConfig {
    botToken: string;
    adminGroupChatId: string;
    qrCodeTopicId?: number;
    createUserTopics?: boolean;
    adminUserIds?: string[]; // ID администраторов
    qrCodeSettings?: {
        width?: number;
        margin?: number;
        color?: {
            dark?: string;
            light?: string;
        };
    };
}