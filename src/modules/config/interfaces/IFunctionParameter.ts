export interface IFunctionParameter {
    name: string;
    type: FunctionType
    description: string;
    required: boolean;
    enum?: string[];
    default?: any;
    format?: string; // Например, 'phone', 'email', 'date'
}

export type FunctionType = 'string' | 'number' | 'boolean' | 'object' | 'array';