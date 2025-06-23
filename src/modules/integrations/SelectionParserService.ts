import { BaseChatModel } from '@langchain/core/dist/language_models/chat_models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { Logger } from '@/modules/logger/Logger';
import { LoggerFactory } from '@/modules/logger/LoggerFactory';

export interface SelectionOption {
    id: number;
    title: string;
    description?: string;
}

export interface ParsedSelection {
    success: boolean;
    selectedId?: number;
    confidence: number;
    explanation?: string;
    error?: string;
}

export class SelectionParserService {
    private logger: Logger;
    private aiModel: BaseChatModel;

    constructor(aiModel: BaseChatModel) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.aiModel = aiModel;
    }


    async parseSelection(
        userInput: string,
        options: SelectionOption[],
        context: 'branch' | 'category' | 'service' | 'staff' | 'time'
    ): Promise<ParsedSelection> {
        try {
            this.logger.debug(`Парсинг выбора "${userInput}" из ${options.length} вариантов (${context})`);

            if (options.length === 0) {
                return {
                    success: false,
                    confidence: 0,
                    error: "Нет доступных вариантов для выбора"
                };
            }

            // Если только один вариант - возвращаем его
            if (options.length === 1) {
                return {
                    success: true,
                    selectedId: options[0].id,
                    confidence: 1.0,
                    explanation: "Единственный доступный вариант"
                };
            }

            const systemPrompt = this.buildSystemPrompt(context);
            const optionsList = this.formatOptionsForAI(options);
            const userPrompt = this.buildUserPrompt(userInput, optionsList, context);

            const response = await this.aiModel.invoke([
                new SystemMessage(systemPrompt),
                new HumanMessage(userPrompt)
            ]);

            const result = this.parseAIResponse(response.content as string, options);

            this.logger.debug(`Результат парсинга: ${JSON.stringify(result)}`);

            return result;

        } catch (error) {
            this.logger.error('Ошибка парсинга выбора', error as Error);
            return {
                success: false,
                confidence: 0,
                error: `Ошибка обработки выбора: ${error}`
            };
        }
    }

    async parseBranchSelection(userInput: string, branches: SelectionOption[]): Promise<ParsedSelection> {
        return this.parseSelection(userInput, branches, 'branch');
    }

    async parseCategorySelection(userInput: string, categories: SelectionOption[]): Promise<ParsedSelection> {
        return this.parseSelection(userInput, categories, 'category');
    }

    async parseServiceSelection(userInput: string, services: SelectionOption[]): Promise<ParsedSelection> {
        return this.parseSelection(userInput, services, 'service');
    }


    async parseStaffSelection(userInput: string, staff: SelectionOption[]): Promise<ParsedSelection> {
        return this.parseSelection(userInput, staff, 'staff');
    }


    async parseTimeSelection(userInput: string, timeSlots: SelectionOption[]): Promise<ParsedSelection> {
        return this.parseSelection(userInput, timeSlots, 'time');
    }

    private buildSystemPrompt(context: string): string {
        const contextNames = {
            branch: 'филиала',
            category: 'категории услуг',
            service: 'услуги',
            staff: 'мастера',
            time: 'времени записи'
        };

        return `Ты - специализированный парсер выбора пользователя для студии красоты.

ЗАДАЧА: Определить какой ID выбрал пользователь из списка вариантов ${contextNames[context as keyof typeof contextNames]}.

ПРАВИЛА АНАЛИЗА:
1. Ищи точные совпадения названий
2. Ищи частичные совпадения ключевых слов
3. Учитывай порядковые номера ("первый", "второй", "1", "2")
4. Учитывай указания ("этот", "эту", "тот", "выбираю")
5. Для времени понимай форматы: "14:30", "в 2 дня", "половина третьего"

ФОРМАТ ОТВЕТА (СТРОГО JSON):
{
  "selected_id": число_или_null,
  "confidence": число_от_0_до_1,
  "explanation": "объяснение_выбора"
}

ПРИМЕРЫ:
Пользователь: "первый"
Ответ: {"selected_id": ID_первого_в_списке, "confidence": 0.9, "explanation": "Выбран первый вариант"}

Пользователь: "хочу шугаринг классический"  
Ответ: {"selected_id": ID_содержащего_"классический_шугаринг", "confidence": 0.8, "explanation": "Найдено совпадение по ключевым словам"}

Пользователь: "не знаю"
Ответ: {"selected_id": null, "confidence": 0.0, "explanation": "Пользователь не сделал выбор"}`;
    }

    private formatOptionsForAI(options: SelectionOption[]): string {
        return options.map((option, index) =>
            `${index + 1}. ID: ${option.id} | "${option.title}"${option.description ? ` | ${option.description}` : ''}`
        ).join('\n');
    }

    private buildUserPrompt(userInput: string, optionsList: string, context: string): string {
        return `ДОСТУПНЫЕ ВАРИАНТЫ:
${optionsList}

СЛОВА ПОЛЬЗОВАТЕЛЯ: "${userInput}"

Определи какой ID выбрал пользователь. Если не можешь определить - верни null.`;
    }

    private parseAIResponse(response: string, options: SelectionOption[]): ParsedSelection {
        try {
            // Пытаемся найти JSON в ответе
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('JSON не найден в ответе');
            }

            const parsed = JSON.parse(jsonMatch[0]);

            // Валидируем структуру ответа
            if (typeof parsed.confidence !== 'number' || parsed.confidence < 0 || parsed.confidence > 1) {
                throw new Error('Неверное значение confidence');
            }

            // Проверяем, что selected_id существует в вариантах
            if (parsed.selected_id !== null) {
                const foundOption = options.find(option => option.id === parsed.selected_id);
                if (!foundOption) {
                    this.logger.warn(`AI вернул несуществующий ID: ${parsed.selected_id}`);
                    return {
                        success: false,
                        confidence: 0,
                        error: "AI вернул несуществующий ID"
                    };
                }
            }

            return {
                success: parsed.selected_id !== null,
                selectedId: parsed.selected_id,
                confidence: parsed.confidence,
                explanation: parsed.explanation || "Выбор определен AI"
            };

        } catch (error) {
            this.logger.error('Ошибка парсинга ответа AI', error as Error);

            // Фолбэк: пытаемся найти числа в ответе
            return this.fallbackParseResponse(response, options);
        }
    }

    private fallbackParseResponse(response: string, options: SelectionOption[]): ParsedSelection {
        // Ищем числа в ответе
        const numbers = response.match(/\b\d+\b/g);

        if (numbers) {
            for (const numStr of numbers) {
                const num = parseInt(numStr);

                // Проверяем как порядковый номер (1-based)
                if (num >= 1 && num <= options.length) {
                    return {
                        success: true,
                        selectedId: options[num - 1].id,
                        confidence: 0.5,
                        explanation: `Фолбэк: найден порядковый номер ${num}`
                    };
                }

                // Проверяем как ID
                const foundOption = options.find(option => option.id === num);
                if (foundOption) {
                    return {
                        success: true,
                        selectedId: num,
                        confidence: 0.6,
                        explanation: `Фолбэк: найден ID ${num}`
                    };
                }
            }
        }

        return {
            success: false,
            confidence: 0,
            error: "Не удалось определить выбор пользователя"
        };
    }


    parseSimpleSelection(userInput: string, options: SelectionOption[]): ParsedSelection | null {
        const input = userInput.toLowerCase().trim();

        // Порядковые номера
        const orderWords = {
            'первый': 0, 'первая': 0, 'первое': 0, '1': 0,
            'второй': 1, 'вторая': 1, 'второе': 1, '2': 1,
            'третий': 2, 'третья': 2, 'третье': 2, '3': 2,
            'четвертый': 3, 'четвертая': 3, 'четвертое': 3, '4': 3,
            'пятый': 4, 'пятая': 4, 'пятое': 4, '5': 4
        };

        for (const [word, index] of Object.entries(orderWords)) {
            if (input.includes(word) && index < options.length) {
                return {
                    success: true,
                    selectedId: options[index].id,
                    confidence: 0.9,
                    explanation: `Простой парсер: найден порядковый номер "${word}"`
                };
            }
        }

        // Точные совпадения названий
        for (const option of options) {
            const optionWords = option.title.toLowerCase().split(/\s+/);
            const inputWords = input.split(/\s+/);

            // Ищем пересечения ключевых слов
            const intersection = optionWords.filter(word =>
                word.length > 3 && inputWords.some(inputWord => inputWord.includes(word))
            );

            if (intersection.length >= 2) {
                return {
                    success: true,
                    selectedId: option.id,
                    confidence: 0.8,
                    explanation: `Простой парсер: найдены ключевые слова: ${intersection.join(', ')}`
                };
            }
        }

        return null; // Не удалось распарсить простым способом
    }
}

export class EnhancedSelectionService {
    private selectionParser: SelectionParserService;
    private cacheService: any; // SimpleJsonCacheService
    private contextService: any; // BookingContextService

    constructor(
        selectionParser: SelectionParserService,
        cacheService: any,
        contextService: any
    ) {
        this.selectionParser = selectionParser;
        this.cacheService = cacheService;
        this.contextService = contextService;
    }

    /**
     * Умный выбор филиала с парсингом
     */
    async smartSelectBranch(userId: string, userInput: string, availableBranches: SelectionOption[]): Promise<{
        success: boolean;
        selectedBranch?: any;
        categories?: any[];
        error?: string;
        needClarification?: boolean;
        suggestions?: string[];
    }> {
        // Сначала пытаемся простой парсинг
        let parseResult = this.selectionParser.parseSimpleSelection(userInput, availableBranches);

        // Если не получилось - используем AI
        if (!parseResult || parseResult.confidence < 0.7) {
            parseResult = await this.selectionParser.parseBranchSelection(userInput, availableBranches);
        }

        if (!parseResult.success || !parseResult.selectedId) {
            return {
                success: false,
                needClarification: true,
                error: "Не удалось определить выбранный филиал",
                suggestions: availableBranches.slice(0, 3).map(b => b.title)
            };
        }

        // Выполняем выбор филиала
        const branch = await this.cacheService.getBranchById(parseResult.selectedId);
        if (!branch) {
            return {
                success: false,
                error: "Филиал не найден"
            };
        }

        // Сохраняем в контексте и получаем категории
        await this.contextService.updateContext(userId, {
            branchId: parseResult.selectedId,
            stage: 'selecting_category'
        });

        const categories = await this.cacheService.getBranchCategories(parseResult.selectedId);

        return {
            success: true,
            selectedBranch: branch,
            categories
        };
    }

    /**
     * Умный выбор категории с парсингом
     */
    async smartSelectCategory(userId: string, userInput: string, availableCategories: SelectionOption[]): Promise<{
        success: boolean;
        selectedCategory?: any;
        services?: any[];
        error?: string;
        needClarification?: boolean;
    }> {
        // Аналогично для категорий
        let parseResult = this.selectionParser.parseSimpleSelection(userInput, availableCategories);

        if (!parseResult || parseResult.confidence < 0.7) {
            parseResult = await this.selectionParser.parseCategorySelection(userInput, availableCategories);
        }

        if (!parseResult.success || !parseResult.selectedId) {
            return {
                success: false,
                needClarification: true,
                error: "Не удалось определить выбранную категорию"
            };
        }

        const bookingContext = await this.contextService.getContext(userId);
        if (!bookingContext?.branchId) {
            return {
                success: false,
                error: "Сначала выберите филиал"
            };
        }

        const services = await this.cacheService.getCategoryServices(
            bookingContext.branchId,
            parseResult.selectedId
        );

        await this.contextService.updateContext(userId, {
            categoryId: parseResult.selectedId,
            stage: 'selecting_service'
        });

        return {
            success: true,
            selectedCategory: { id: parseResult.selectedId },
            services
        };
    }

    // Аналогично для остальных типов выбора...
}

// Функция создания парсера
export function createSelectionParser(aiModel: BaseChatModel): SelectionParserService {
    return new SelectionParserService(aiModel);
}