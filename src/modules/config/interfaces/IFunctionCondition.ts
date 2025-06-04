export interface IFunctionCondition {
    type: FunctionConditionEnum
    value: string | string[];
    operator?: FunctionConditionOperator
}

export enum FunctionConditionEnum {
    'keyword',
    'intent',
    'context',
    'user'
}

export type FunctionConditionOperator = 'contains' | 'equals' | 'startsWith' | 'regex';