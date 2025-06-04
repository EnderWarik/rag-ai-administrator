import {BaseChatModel} from "@langchain/core/dist/language_models/chat_models";

export interface IAIModel {
    getModel(): BaseChatModel
}