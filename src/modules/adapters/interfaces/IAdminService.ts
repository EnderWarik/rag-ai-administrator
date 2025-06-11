import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {IUserTopic} from "@/modules/adapters/telegram/interfaces/IUserTopic";

export interface IAdminService {
    start(): Promise<void>

    stop(): Promise<void>

    sendQRCode(qrCodeText: string, platform: string): Promise<void>

    checkTopicExists(topicId: string): Promise<boolean>

    getOrCreateUserTopic(userId: string, platform: string, userName?: string): Promise<IUserTopic | null>

    logUserMessage(message: IMessage): Promise<void>
}