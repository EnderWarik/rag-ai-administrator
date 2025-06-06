import {IMemoryData} from "@/modules/memory/interfaces/IMemoryData";

export interface IMemoryStorage {
    store(memory: IMemoryData): Promise<void>;

    search(query: string, userId: string, limit: number, platform?: string,): Promise<IMemoryData[]>;

    getAll(userId: string): Promise<IMemoryData[]>;

    delete(id: string): Promise<void>;
}