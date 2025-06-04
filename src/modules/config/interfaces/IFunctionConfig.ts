import {IFunctionCondition} from "@/modules/config/interfaces/IFunctionCondition";
import {IFunctionParameter} from "@/modules/config/interfaces/IFunctionParameter";

export interface IFunctionConfig {
    name: string;
    description: string;
    parameters: IFunctionParameter[];
    enabled: boolean;
    handler?: string;
    conditions?: IFunctionCondition[];
    examples?: string[];
    priority?: number; // Приоритет вызова функции (чем меньше, тем выше)
}