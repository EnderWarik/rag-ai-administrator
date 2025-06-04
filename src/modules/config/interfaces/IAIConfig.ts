import {IFunctionConfig} from "@/modules/config/interfaces/IFunctionConfig";
import {IInstructionConfig} from "@/modules/config/interfaces/IInstructionConfig";
import {IModelConfig} from "@/modules/config/interfaces/IModelConfig";

export interface IAIConfig {
    model: IModelConfig;
    instructions?: IInstructionConfig;
    functions?: IFunctionConfig[];
}