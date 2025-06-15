import {BaseMessage} from "@langchain/core/messages";
import {Conversation} from "@/modules/db/entities/Conversation";

export interface IConversationService {
    saveMessages(userId: string, messages: BaseMessage[]): Promise<void>;

    getMessages(userId: string, limit?: number): Promise<Conversation[]>

    getMessageCount(userId: string): Promise<number>;

    clearOldMessages(userId: string, keepLast: number): Promise<number>;
}
