import {Logger} from "@/modules/logger/Logger";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {IFunctionParameter} from "@/modules/config/interfaces/IFunctionParameter";

export interface ExtractionRule {
    type: 'regex' | 'keyword' | 'position' | 'context' | 'llm';
    pattern?: RegExp | string;
    extractor?: (text: string, context?: any) => any;
    transformer?: (value: any) => any;
}

export class ParameterExtractor {
    private logger: Logger;
    private extractionRules: Map<string, Map<string, ExtractionRule[]>> = new Map();

    constructor() {
        this.logger = createLogger("ParameterExtractor");
        this.initializeDefaultRules();
    }

    public addExtractionRule(functionName: string, paramName: string, rule: ExtractionRule): void {
        if (!this.extractionRules.has(functionName)) {
            this.extractionRules.set(functionName, new Map());
        }

        const functionRules = this.extractionRules.get(functionName)!;
        if (!functionRules.has(paramName)) {
            functionRules.set(paramName, []);
        }

        functionRules.get(paramName)!.push(rule);
    }

    public async extractParameters(
        text: string,
        functionName: string,
        parameters: IFunctionParameter[],
        context?: any
    ): Promise<Record<string, any>> {
        const result: Record<string, any> = {};

        for (const param of parameters) {
            const value = await this.extractParameter(text, functionName, param, context);

            if (value !== null && value !== undefined) {
                result[param.name] = value;
            } else if (param.default !== undefined) {
                result[param.name] = param.default;
            } else if (param.required) {
                // Для обязательных параметров пытаемся использовать контекст
                const contextValue = this.extractFromContext(param.name, context);
                if (contextValue !== null) {
                    result[param.name] = contextValue;
                } else {
                    this.logger.warn(`Не удалось извлечь обязательный параметр ${param.name}`, {
                        function: functionName,
                        text: text.substring(0, 50)
                    });
                    // Для некоторых параметров можем попробовать запросить у пользователя
                    // Но пока просто пропускаем
                }
            }
        }

        return result;
    }

    // Метод для добавления кастомных правил извлечения
    public addCustomExtractor(
        functionName: string,
        paramName: string,
        extractor: (text: string, context?: any) => any
    ): void {
        this.addExtractionRule(functionName, paramName, {
            type: 'context',
            extractor
        });
    }

    // Специальные экстракторы для конкретных функций
    public addServiceExtractor(): void {
        this.addExtractionRule('getServiceInfo', 'serviceName', {
            type: 'context',
            extractor: (text: string) => {
                // Расширенная логика для извлечения названия услуги
                const patterns = [
                    {regex: /(?:цен[аы]|стоимость|стоит|прайс).*?(шугаринг|депиляц\w+)?\s*(\w+)/i, group: 2},
                    {regex: /(\w+)\s*(?:шугаринг|депиляция)/i, group: 1},
                    {regex: /(?:шугаринг|депиляция)\s+(\w+)/i, group: 1}
                ];

                for (const pattern of patterns) {
                    const match = text.match(pattern.regex);
                    if (match && match[pattern.group]) {
                        return this.normalizeServiceName(match[pattern.group]);
                    }
                }

                return null;
            }
        });
    }

    private initializeDefaultRules(): void {
        // Правила для извлечения телефонов
        this.addExtractionRule('*', 'phone', {
            type: 'regex',
            pattern: /(?:\+7|8|7)?[\s-]?\(?(\d{3})\)?[\s-]?(\d{3})[\s-]?(\d{2})[\s-]?(\d{2})/g,
            transformer: (match: RegExpMatchArray) => {
                const digits = match[0].replace(/\D/g, '');
                if (digits.length === 10) {
                    return '+7' + digits;
                } else if (digits.length === 11 && (digits[0] === '7' || digits[0] === '8')) {
                    return '+7' + digits.substring(1);
                }
                return '+' + digits;
            }
        });

        // Правила для email
        this.addExtractionRule('*', 'email', {
            type: 'regex',
            pattern: /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi,
            transformer: (match: RegExpMatchArray) => match[1].toLowerCase()
        });

        // Правила для дат
        this.addExtractionRule('*', 'date', {
            type: 'context',
            extractor: (text: string) => {
                const today = new Date();
                const tomorrow = new Date(today);
                tomorrow.setDate(tomorrow.getDate() + 1);

                const dateMap: Record<string, Date> = {
                    'сегодня': today,
                    'завтра': tomorrow,
                    'послезавтра': new Date(today.setDate(today.getDate() + 2))
                };

                for (const [keyword, date] of Object.entries(dateMap)) {
                    if (text.toLowerCase().includes(keyword)) {
                        return date.toISOString().split('T')[0];
                    }
                }

                // Пробуем найти дату в формате ДД.ММ.ГГГГ
                const dateMatch = text.match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/);
                if (dateMatch) {
                    const day = parseInt(dateMatch[1]);
                    const month = parseInt(dateMatch[2]) - 1;
                    const year = dateMatch[3].length === 2
                        ? 2000 + parseInt(dateMatch[3])
                        : parseInt(dateMatch[3]);
                    return new Date(year, month, day).toISOString().split('T')[0];
                }

                return null;
            }
        });

        // Правила для времени
        this.addExtractionRule('*', 'time', {
            type: 'regex',
            pattern: /(\d{1,2}):(\d{2})(?::(\d{2}))?/g,
            transformer: (match: RegExpMatchArray) => {
                const hours = match[1].padStart(2, '0');
                const minutes = match[2].padStart(2, '0');
                return `${hours}:${minutes}`;
            }
        });

        // Правила для имен филиалов
        this.addExtractionRule('*', 'branchName', {
            type: 'keyword',
            extractor: (text: string) => {
                const branches = [
                    {keywords: ['спортивная', 'спортивной'], name: 'Спортивная'},
                    {keywords: ['семеновская', 'семеновской', 'семёновская'], name: 'Семёновская'},
                    {keywords: ['вднх'], name: 'ВДНХ'},
                    {keywords: ['пушкинская', 'пушкинской', 'тверская', 'чеховская'], name: 'Пушкинская'},
                    {keywords: ['некрасовка', 'некрасовке'], name: 'Некрасовка'}
                ];

                const lowerText = text.toLowerCase();
                for (const branch of branches) {
                    if (branch.keywords.some(keyword => lowerText.includes(keyword))) {
                        return branch.name;
                    }
                }
                return null;
            }
        });

        // Правила для услуг
        this.addExtractionRule('*', 'serviceName', {
            type: 'keyword',
            extractor: (text: string) => {
                const services = [
                    {
                        keywords: ['бикини', 'bikini', 'зона бикини', 'глубокое бикини'],
                        name: 'Шугаринг глубокого бикини'
                    },
                    {
                        keywords: ['ноги полностью', 'ног полностью', 'полная депиляция ног'],
                        name: 'Депиляция ног полностью'
                    },
                    {
                        keywords: ['голени', 'голень'],
                        name: 'Депиляция голеней'
                    },
                    {
                        keywords: ['подмышки', 'подмышек', 'подмышечные впадины'],
                        name: 'Депиляция подмышек'
                    },
                    {
                        keywords: ['руки полностью', 'рук полностью'],
                        name: 'Депиляция рук полностью'
                    },
                    {
                        keywords: ['лицо', 'лица', 'усики', 'верхняя губа'],
                        name: 'Депиляция лица'
                    }
                ];

                const lowerText = text.toLowerCase();

                // Сначала ищем более специфичные совпадения
                for (const service of services) {
                    for (const keyword of service.keywords) {
                        if (lowerText.includes(keyword)) {
                            return service.name;
                        }
                    }
                }

                // Если не нашли специфичную услугу, пробуем общие
                if (lowerText.includes('шугаринг') || lowerText.includes('депиляц')) {
                    // Извлекаем зону после слова "шугаринг" или "депиляция"
                    const zoneMatch = text.match(/(?:шугаринг|депиляция)\s+(\w+)/i);
                    if (zoneMatch) {
                        return `Шугаринг ${zoneMatch[1]}`;
                    }
                }

                return null;
            }
        });

        // Правила для извлечения ID записи
        this.addExtractionRule('*', 'bookingId', {
            type: 'regex',
            pattern: /(?:запись\s*(?:№|номер|id)?|id\s*:?)\s*(\d+)/i,
            transformer: (match: RegExpMatchArray) => match[1]
        });

        // Правила для причин
        this.addExtractionRule('*', 'reason', {
            type: 'context',
            extractor: (text: string) => {
                // Для параметра reason берем весь текст или его часть
                if (text.length > 200) {
                    return text.substring(0, 200) + '...';
                }
                return text;
            }
        });
    }

    private async extractParameter(
        text: string,
        functionName: string,
        param: IFunctionParameter,
        context?: any
    ): Promise<any> {
        // Получаем правила для конкретной функции или общие правила
        const functionRules = this.extractionRules.get(functionName);
        const globalRules = this.extractionRules.get('*');

        // Сначала пробуем правила для конкретной функции
        if (functionRules?.has(param.name)) {
            const value = await this.applyRules(text, functionRules.get(param.name)!, context);
            if (value !== null) return value;
        }

        // Затем пробуем глобальные правила
        if (globalRules?.has(param.name)) {
            const value = await this.applyRules(text, globalRules.get(param.name)!, context);
            if (value !== null) return value;
        }

        // Пробуем извлечь по формату параметра
        if (param.format && globalRules?.has(param.format)) {
            const value = await this.applyRules(text, globalRules.get(param.format)!, context);
            if (value !== null) return value;
        }

        // Для enum пробуем найти совпадение
        if (param.enum && Array.isArray(param.enum)) {
            const lowerText = text.toLowerCase();
            for (const enumValue of param.enum) {
                if (lowerText.includes(enumValue.toLowerCase())) {
                    return enumValue;
                }
            }
        }

        return null;
    }

    private async applyRules(text: string, rules: ExtractionRule[], context?: any): Promise<any> {
        for (const rule of rules) {
            try {
                let value = null;

                switch (rule.type) {
                    case 'regex':
                        if (rule.pattern instanceof RegExp) {
                            const match = text.match(rule.pattern);
                            if (match) {
                                value = rule.transformer ? rule.transformer(match) : match[0];
                            }
                        }
                        break;

                    case 'keyword':
                    case 'context':
                        if (rule.extractor) {
                            value = await rule.extractor(text, context);
                        }
                        break;

                    case 'position':
                        // Можно добавить извлечение по позиции в тексте
                        break;

                    case 'llm':
                        // Можно добавить извлечение с помощью LLM
                        break;
                }

                if (value !== null && value !== undefined) {
                    return value;
                }
            } catch (error) {
                this.logger.error(`Ошибка применения правила извлечения`, error as Error);
            }
        }

        return null;
    }

    // Извлечение из контекста разговора
    private extractFromContext(paramName: string, context: any): any {
        if (!context) return null;

        // Проверяем сохраненные данные пользователя
        if (context.userId && paramName === 'phone') {
            // Здесь можно обратиться к БД за сохраненным телефоном пользователя
            return null;
        }

        // Проверяем предыдущие сообщения
        if (context.messages && Array.isArray(context.messages)) {
            // Ищем в предыдущих сообщениях
            for (let i = context.messages.length - 1; i >= 0; i--) {
                const msg = context.messages[i];
                if (msg.content) {
                    // Пробуем извлечь параметр из предыдущих сообщений
                    // Это может быть полезно для многошаговых диалогов
                }
            }
        }

        return null;
    }

    private normalizeServiceName(rawName: string): string {
        const normalizations: Record<string, string> = {
            'ног': 'Депиляция ног полностью',
            'ноги': 'Депиляция ног полностью',
            'ножки': 'Депиляция ног полностью',
            'голень': 'Депиляция голеней',
            'голени': 'Депиляция голеней',
            'бикини': 'Шугаринг глубокого бикини',
            'подмышки': 'Депиляция подмышек',
            'подмышек': 'Депиляция подмышек',
            'руки': 'Депиляция рук полностью',
            'рук': 'Депиляция рук полностью',
            'лицо': 'Депиляция лица',
            'лица': 'Депиляция лица'
        };

        const lower = rawName.toLowerCase();
        return normalizations[lower] || rawName;
    }
}