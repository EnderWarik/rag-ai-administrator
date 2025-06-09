import {
    ConversationGetParams,
    ConversationSaveParams,
    IShortMemoryBaseParams,
    MessagesCleanupParams,
    SummaryUpdateParams
} from "@/modules/memory/short/interfaces/IShortMemoryBaseParams";
import {Conversation} from "@/modules/db/entities/Conversation";

export interface IShortTermMemory {
    saveConversation(params: ConversationSaveParams): Promise<void>;

    getConversation(params: ConversationGetParams): Promise<Conversation[]>

    getSummary(params: IShortMemoryBaseParams): Promise<string | null>

    updateSummary(params: SummaryUpdateParams): Promise<void>

    clearOldMessages(params: MessagesCleanupParams): Promise<void>
}