import {IToolConfig} from "@/modules/config/interfaces/IToolConfig";
import {IFunctionConfig} from "@/modules/config/interfaces/IFunctionConfig";
import {IInstructionConfig} from "@/modules/config/interfaces/IInstructionConfig";
import {IModelConfig} from "@/modules/config/interfaces/IModelConfig";

export interface IAIConfig {
    model: IModelConfig;
    systemPrompt?: string;
    instructions?: IInstructionConfig;
    functions?: IFunctionConfig[];
    tools?: IToolConfig[];
}