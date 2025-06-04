export interface IToolConfig {
    name: string;
    type: ToolConfigType;
    enabled: boolean;
    config?: Record<string, any>;
}

export type ToolConfigType = 'retrieval' | 'code_interpreter' | 'custom';