import {IShortTermConfig} from "@/modules/config/interfaces/memory/IShortTermConfig";
import {ILongTermConfig} from "@/modules/config/interfaces/memory/ILongTermConfig";
import {SummaryConfig} from "@/modules/config/interfaces/memory/ISummaryConfig";

export interface MemoryConfig {
    shortTerm: IShortTermConfig;
    longTerm: ILongTermConfig;
    summary: SummaryConfig;
}