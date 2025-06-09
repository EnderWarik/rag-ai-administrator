import {BaseMessage} from "@langchain/core/messages";

interface IShortMemoryBaseParams {
    userId: string;
    platform: string;
}

interface IWithMessages {
    messages: BaseMessage[];
}

interface IWithQueryOptions {
    limit?: number;
    offset?: number;
}

interface IWithSummaryData {
    summary: string;
}

interface IWithCleanupOptions {
    keepLast: number;
}

type ConversationSaveParams = IShortMemoryBaseParams & IWithMessages;
type ConversationGetParams = IShortMemoryBaseParams & IWithQueryOptions;
type SummaryUpdateParams = IShortMemoryBaseParams & IWithSummaryData;
type MessagesCleanupParams = IShortMemoryBaseParams & IWithCleanupOptions;


export {
    IShortMemoryBaseParams, IWithMessages, IWithQueryOptions, IWithSummaryData, IWithCleanupOptions,
    ConversationSaveParams, ConversationGetParams, SummaryUpdateParams, MessagesCleanupParams
};