import {IMemoryData} from "@/modules/memory/interfaces/IMemoryData";

export interface IMemoryExtractor {
    extractMemories(messages: string[], userId: string, platform: string): Promise<IMemoryData[]>;
}
