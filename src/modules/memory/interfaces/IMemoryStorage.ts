import {IMemoryData} from "@/modules/memory/interfaces/IMemoryData";

export interface IMemoryStorage {
    store(memory: IMemoryData): Promise<void>;

    search(query: string, userId: string, platform: string, limit: number): Promise<IMemoryData[]>;

    getAll(userId: string): Promise<IMemoryData[]>;

    delete(id: string): Promise<void>;
}