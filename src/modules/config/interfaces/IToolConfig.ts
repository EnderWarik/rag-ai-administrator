export interface IToolConfig {
    name: string;
    type: ToolConfigType;
    enabled: boolean;
    config?: Record<string, any>;
}

export type ToolConfigType = 'function' | 'retrieval' | 'code_interpreter';