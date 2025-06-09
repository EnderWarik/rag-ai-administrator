import {BaseMessage} from "@langchain/core/messages";
import {Conversation} from "@/modules/db/entities/Conversation";

export interface IConversationService {
    saveMessages(userId: string, platform: string, messages: BaseMessage[]): Promise<void>;

    getMessages(userId: string, platform: string, limit?: number): Promise<Conversation[]>

    getMessageCount(userId: string, platform: string): Promise<number>;

    clearOldMessages(userId: string, platform: string, keepLast: number): Promise<number>;
}
