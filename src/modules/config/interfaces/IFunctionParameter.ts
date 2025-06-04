export interface IFunctionParameter {
    name: string;
    type: FunctionType;
    description: string;
    required: boolean;
    enum?: string[];
    default?: any;
}

export type FunctionType = 'string' | 'number' | 'boolean' | 'object' | 'array';