import {IToolConfig} from "@/modules/config/interfaces/IToolConfig";
import {IFunctionConfig} from "@/modules/config/interfaces/functions/IFunctionConfig";
import {IInstructionConfig} from "@/modules/config/interfaces/IInstructionConfig";
import {IModelConfig} from "@/modules/config/interfaces/IModelConfig";
import {IMemoryConfig} from "@/modules/memory/interfaces/IMemoryConfig";

export interface IAIConfig {
    model: IModelConfig;
    memory: IMemoryConfig;
    systemPrompt: string;
    instructions?: IInstructionConfig;
    functions?: IFunctionConfig[];
    tools?: IToolConfig[];
}