import {Logger} from "@/modules/logger/Logger";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {IFunctionConfig} from "@/modules/config/interfaces/IFunctionConfig";
import {FunctionConditionEnum, IFunctionCondition} from "@/modules/config/interfaces/IFunctionCondition";
import {
    DEFAULT_MODEL_CONTEXT_WINDOW,
    DEFAULT_MODEL_MAX_TOKENS,
    DEFAULT_MODEL_TEMPERATURE
} from "@/modules/config/constants";

export class AIConfigManager {
    private logger: Logger;
    private config: IAIConfig;
    private configPath: string;

    constructor(configPath: string) {
        this.logger = createLogger("AIConfigManager");
        this.configPath = configPath;
        this.config = this.loadConfig();

    }


    public async detectFunctionsToCall(message: string, context?: any): Promise<IFunctionConfig[]> {
        if (!this.config.functions) return [];

        const functionsToCall: Array<{ func: IFunctionConfig; score: number }> = [];

        for (const func of this.config.functions) {
            if (!func.enabled || !func.conditions) continue;

            let totalScore = 0;
            let matchedConditions = 0;

            for (const condition of func.conditions) {
                const score = this.evaluateCondition(message, condition, context);
                if (score > 0) {
                    totalScore += score;
                    matchedConditions++;
                }
            }

            if (matchedConditions > 0) {
                functionsToCall.push({
                    func,
                    score: totalScore / func.conditions.length // Нормализуем скор
                });
            }
        }

        return functionsToCall.map(item => item.func);
    }


    // Генерация промпта с описанием функций
    public generateFunctionsPrompt(): string {
        if (!this.config.functions || this.config.functions.length === 0) {
            return '';
        }

        let prompt = '\n\n# Доступные функции\n\n';

        for (const func of this.config.functions) {
            if (!func.enabled) continue;

            prompt += `## ${func.name}\n`;
            prompt += `${func.description}\n\n`;

            if (func.parameters.length > 0) {
                prompt += 'Параметры:\n';
                for (const param of func.parameters) {
                    prompt += `- ${param.name} (${param.type}${param.required ? ', обязательный' : ''}): ${param.description}\n`;
                }
                prompt += '\n';
            }

            if (func.examples && func.examples.length > 0) {
                prompt += 'Примеры использования:\n';
                for (const example of func.examples) {
                    prompt += `- "${example}"\n`;
                }
                prompt += '\n';
            }
        }

        return prompt;
    }

    public getConfig(): IAIConfig {
        return this.config;
    }

    private loadConfig(): IAIConfig {
        try {
            const configFile = fs.readFileSync(this.configPath, 'utf8');
            const ext = path.extname(this.configPath);

            let config: IAIConfig;
            if (ext === '.yaml' || ext === '.yml') {
                config = yaml.load(configFile) as IAIConfig;
            } else {
                config = JSON.parse(configFile);
            }

            this.logger.info("Конфигурация загружена", {
                model: config.model.name,
                functionsCount: config.functions?.length || 0
            });

            return this.validateConfig(config);
        } catch (error) {
            this.logger.error("Ошибка загрузки конфигурации", error as Error);
            return this.getDefaultConfig();
        }
    }

    private validateConfig(config: IAIConfig): IAIConfig {
        if (!config.model || !config.model.name) {
            throw new Error("Модель должна быть указана в конфигурации");
        }

        //todo: уточнить по кол-ву токенам
        config.model.temperature = config.model.temperature ?? DEFAULT_MODEL_TEMPERATURE;
        config.model.maxTokens = config.model.maxTokens ?? DEFAULT_MODEL_MAX_TOKENS;

        //todo: уточнить по contextWindow
        if (config.instructions) {
            config.instructions.contextWindow = config.instructions.contextWindow ?? DEFAULT_MODEL_CONTEXT_WINDOW;
        }

        return config;
    }


    private getDefaultConfig(): IAIConfig {
        return {
            model: {
                provider: 'openai',
                name: 'gpt-4o-mini',
                temperature: 0.7,
                maxTokens: 2000
            },
            systemPrompt: "Ты полезный AI-ассистент",
            instructions: {
                role: "assistant",
                contextWindow: 10,
            },
            functions: []
        };
    }


    // Оценка условия
    private evaluateCondition(message: string, condition: IFunctionCondition, context?: any): number {
        const baseScore = condition.score || 1;

        switch (condition.type) {
            case FunctionConditionEnum.keyword:
                return this.evaluateKeywordCondition(message, condition) ? baseScore : 0;

            case FunctionConditionEnum.regex:
                return this.evaluateRegexCondition(message, condition) ? baseScore : 0;

            case FunctionConditionEnum.intent:
                return this.evaluateIntentCondition(message, condition, context) ? baseScore : 0;

            case FunctionConditionEnum.context:
                return this.evaluateContextCondition(context, condition) ? baseScore : 0;

            case FunctionConditionEnum.custom:
                return this.evaluateCustomCondition(message, condition, context) ? baseScore : 0;

            default:
                return 0;
        }
    }

    private evaluateKeywordCondition(message: string, condition: IFunctionCondition): boolean {
        const values = Array.isArray(condition.value) ? condition.value : [condition.value];
        const text = condition.caseSensitive ? message : message.toLowerCase();

        return values.some((value: any) => {
            const searchValue = condition.caseSensitive ? String(value) : String(value).toLowerCase();

            switch (condition.operator) {
                case 'contains':
                    return text.includes(searchValue);
                case 'equals':
                    return text === searchValue;
                case 'startsWith':
                    return text.startsWith(searchValue);
                case 'endsWith':
                    return text.endsWith(searchValue);
                default:
                    return text.includes(searchValue);
            }
        });
    }

    private evaluateRegexCondition(message: string, condition: IFunctionCondition): boolean {
        const regex = condition.value instanceof RegExp
            ? condition.value
            : new RegExp(String(condition.value), condition.caseSensitive ? '' : 'i');

        return regex.test(message);
    }

    private evaluateIntentCondition(message: string, condition: IFunctionCondition, context?: any): boolean {
        const intentKeywords: Record<string, string[]> = {
            'booking': ['записаться', 'запись', 'забронировать', 'свободное время'],
            'cancel': ['отменить', 'отмена', 'не приду', 'не смогу'],
            'info': ['информация', 'узнать', 'расскажите', 'что такое'],
            'complaint': ['жалоба', 'плохо', 'недоволен', 'ужасно'],
            'price': ['цена', 'стоимость', 'сколько стоит', 'прайс'],
        };

        const intents = Array.isArray(condition.value) ? condition.value : [condition.value];

        return intents.some((intent: any) => {
            const keywords = intentKeywords[String(intent)] || [];
            return keywords.some(keyword =>
                message.toLowerCase().includes(keyword)
            );
        });
    }

    private evaluateContextCondition(context: any, condition: IFunctionCondition): boolean {
        if (!context) return false;

        // Проверяем наличие определенных полей в контексте
        const contextKeys = Array.isArray(condition.value) ? condition.value : [condition.value];

        return contextKeys.every((key: any) => {
            const keys = String(key).split('.');
            let value = context;

            for (const k of keys) {
                if (value && typeof value === 'object' && k in value) {
                    value = value[k];
                } else {
                    return false;
                }
            }

            return value !== undefined && value !== null;
        });
    }

    private evaluateCustomCondition(message: string, condition: IFunctionCondition, context?: any): boolean {
        // Для кастомных условий можно использовать функции-предикаты
        // const customHandlerName = String(condition.value);
        // const handler = this.functionHandlers.get(`condition_${customHandlerName}`);
        //
        // if (handler) {
        //     try {
        //         return handler(message, context);
        //     } catch (error) {
        //         this.logger.error(`Ошибка в кастомном условии ${customHandlerName}`, error as Error);
        //         return false;
        //     }
        // }

        return false;
    }

    private saveConfig(): void {
        try {
            const ext = path.extname(this.configPath);
            let content: string;

            if (ext === '.yaml' || ext === '.yml') {
                content = yaml.dump(this.config);
            } else {
                content = JSON.stringify(this.config, null, 2);
            }

            fs.writeFileSync(this.configPath, content);
            this.logger.info("Конфигурация сохранена");
        } catch (error) {
            this.logger.error("Ошибка сохранения конфигурации", error as Error);
        }
    }
}
