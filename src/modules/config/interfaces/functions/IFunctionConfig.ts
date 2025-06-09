import {IFunctionParameter} from "@/modules/config/interfaces/functions/IFunctionParameter";
import {IFunctionCondition} from "@/modules/config/interfaces/functions/IFunctionCondition";

export interface IFunctionConfig {
    name: string;
    description: string;
    parameters: IFunctionParameter[];
    enabled: boolean;
    conditions?: IFunctionCondition[];
    examples?: string[];
}