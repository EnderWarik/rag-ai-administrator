export interface IFunctionParameter {
    name: string;
    type: FunctionType
    description: string;
    required: boolean;
    enum?: any[];
    default?: any;
    format?: string; // Например, 'phone', 'email', 'date'
}

export type FunctionType = 'string' | 'number' | 'boolean' | 'object' | 'array';