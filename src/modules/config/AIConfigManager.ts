import {Logger} from "@/modules/logger/Logger";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {FunctionConditionEnum, IFunctionCondition} from "@/modules/config/interfaces/IFunctionCondition";

export class AIConfigManager {
    private logger: Logger;
    private config: IAIConfig;
    private configPath: string;
    private functionHandlers: Map<string, Function> = new Map();

    constructor(configPath: string) {
        this.logger = createLogger("AIConfigManager");
        this.configPath = configPath
        this.config = this.loadConfig();
        this.registerDefaultHandlers();
    }

    public registerFunctionHandler(name: string, handler: Function): void {
        this.functionHandlers.set(name, handler);
        this.logger.debug(`Зарегистрирован обработчик функции: ${name}`);
    }

    public shouldCallFunction(functionName: string, message: string, context?: any): boolean {
        const func = this.config.functions?.find(f => f.name === functionName);
        if (!func || !func.enabled || !func.conditions) return false;

        return func.conditions.some(condition => {
            switch (condition.type) {
                case FunctionConditionEnum.keyword:
                    return this.checkKeywordCondition(message, condition);
                case FunctionConditionEnum.intent:
                    return this.checkIntentCondition(message, condition);
                case FunctionConditionEnum.context:
                    return this.checkContextCondition(context, condition);
                default:
                    return false;
            }
        });
    }

    // Выполнение функции
    public async executeFunction(functionName: string, parameters: any): Promise<any> {
        const handler = this.functionHandlers.get(functionName);
        if (!handler) {
            this.logger.warn(`Обработчик для функции ${functionName} не найден`);
            return {error: `Функция ${functionName} не реализована`};
        }

        try {
            const result = await handler(parameters);
            this.logger.info(`Функция ${functionName} выполнена успешно`, {parameters, result});
            return result;
        } catch (error) {
            this.logger.error(`Ошибка выполнения функции ${functionName}`, error as Error);
            return {error: `Ошибка выполнения функции: ${(error as Error).message}`};
        }
    }

    // Получение функций для LangChain
    public getLangChainFunctions(): any[] {
        if (!this.config.functions) return [];

        return this.config.functions
            .filter(f => f.enabled)
            .map(func => ({
                name: func.name,
                description: func.description,
                parameters: {
                    type: "object",
                    properties: func.parameters.reduce((acc, param) => {
                        acc[param.name] = {
                            type: param.type,
                            description: param.description,
                            enum: param.enum,
                            default: param.default
                        };
                        return acc;
                    }, {} as any),
                    required: func.parameters
                        .filter(p => p.required)
                        .map(p => p.name)
                }
            }));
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

            this.logger.info("Конфигурация успешно загружена", {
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
        // Базовая валидация
        if (!config.model || !config.model.name) {
            throw new Error("Модель должна быть указана в конфигурации");
        }

        // Установка значений по умолчанию
        config.model.temperature = config.model.temperature ?? 0.7;
        config.model.maxTokens = config.model.maxTokens ?? 2000;

        if (config.instructions) {
            config.instructions.contextWindow = config.instructions.contextWindow ?? 10;
            config.instructions.responseFormat = config.instructions.responseFormat ?? 'text';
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
            instructions: {
                systemRole: "Вы полезный AI-ассистент",
                contextWindow: 10,
                responseFormat: 'text'
            },
            functions: []
        };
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

    private registerDefaultHandlers(): void {
        // Регистрируем стандартные обработчики
        this.registerFunctionHandler('getCurrentTime', this.getCurrentTimeHandler);
        this.registerFunctionHandler('searchWeb', this.searchWebHandler);
        this.registerFunctionHandler('calculateMath', this.calculateMathHandler);
        this.registerFunctionHandler('getWeather', this.getWeatherHandler);
    }

    // Примеры обработчиков функций
    private getCurrentTimeHandler = async (params: any): Promise<any> => {
        this.logger.info("Вызвана функция getCurrentTime", params);
        const timezone = params.timezone || 'UTC';
        const now = new Date();
        return {
            time: now.toLocaleTimeString('ru-RU', {timeZone: timezone}),
            date: now.toLocaleDateString('ru-RU', {timeZone: timezone}),
            timezone: timezone
        };
    }

    private searchWebHandler = async (params: any): Promise<any> => {
        this.logger.info("Вызвана функция searchWeb", params);
        // Здесь была бы реальная логика поиска
        return {
            results: [
                {title: "Результат 1", url: "https://example.com", snippet: "Описание..."},
                {title: "Результат 2", url: "https://example.com", snippet: "Описание..."}
            ],
            query: params.query
        };
    }

    private calculateMathHandler = async (params: any): Promise<any> => {
        this.logger.info("Вызвана функция calculateMath", params);
        try {
            // В реальности используйте безопасный парсер математических выражений
            const result = eval(params.expression);
            return {result, expression: params.expression};
        } catch (error) {
            return {error: "Ошибка вычисления", expression: params.expression};
        }
    }

    private getWeatherHandler = async (params: any): Promise<any> => {
        this.logger.info("Вызвана функция getWeather", params);
        // Заглушка для примера
        return {
            location: params.location,
            temperature: 20,
            conditions: "Солнечно",
            humidity: 65
        };
    }

    private checkKeywordCondition(message: string, condition: IFunctionCondition): boolean {
        const values = Array.isArray(condition.value) ? condition.value : [condition.value];
        const lowerMessage = message.toLowerCase();

        switch (condition.operator) {
            case 'contains':
                return values.some(v => lowerMessage.includes(v.toLowerCase()));
            case 'equals':
                return values.some(v => lowerMessage === v.toLowerCase());
            case 'startsWith':
                return values.some(v => lowerMessage.startsWith(v.toLowerCase()));
            case 'regex':
                return values.some(v => new RegExp(v, 'i').test(message));
            default:
                return values.some(v => lowerMessage.includes(v.toLowerCase()));
        }
    }

    private checkIntentCondition(message: string, condition: IFunctionCondition): boolean {
        // Здесь была бы логика определения намерений
        // Для примера просто проверяем ключевые слова
        return this.checkKeywordCondition(message, condition);
    }

    private checkContextCondition(context: any, condition: IFunctionCondition): boolean {
        // Проверка контекста разговора
        if (!context) return false;
        // Реализуйте логику проверки контекста
        return false;
    }
}