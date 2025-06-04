export interface IFunctionCondition {
    type: FunctionConditionEnum;
    value: string | string[] | RegExp;
    operator?: FunctionConditionOperator;
    caseSensitive?: boolean;
    score?: number;
}

export enum FunctionConditionEnum {
    'keyword',
    'intent',
    'regex',
    'context',
    'custom'
}

export type FunctionConditionOperator = 'contains' | 'equals' | 'startsWith' | 'endsWith' | 'matches';