import { BaseChatModel } from '@langchain/core/dist/language_models/chat_models';
import {BaseMessage, HumanMessage, SystemMessage} from '@langchain/core/messages';
import { Logger } from '@/modules/logger/Logger';
import { LoggerFactory } from '@/modules/logger/LoggerFactory';

export interface SelectionOption {
    id: number;
    title: string;
    description?: string;
    price?: string
    [type: string]: any;
}

export interface ParsedSelection {
    success: boolean;
    selectedId?: number;
    confidence: number;
    explanation?: string;
    error?: string;
}

export interface ConversationContext {
    lastBotMessage?: string;
    lastUserMessage?: string;
    messageHistory?: BaseMessage[];
    userName?: string;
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
        context: 'branch' | 'category' | 'service' | 'staff' | 'time',
        conversationContext?: ConversationContext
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

            // Сначала пробуем простой парсинг
            // const simpleResult = this.parseSimpleSelection(userInput, options, conversationContext);
            // if (simpleResult && simpleResult.confidence >= 0.7) {
            //     console.log("simpleResult", simpleResult)
            //     return simpleResult;
            // }

            // Если простой парсинг не сработал - используем ИИ с контекстом
            const systemPrompt = this.buildSystemPrompt(context);
            const optionsList = this.formatOptionsForAI(options);
            const userPrompt = this.buildUserPromptWithContext(userInput, optionsList, context, conversationContext);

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

    async parseBranchSelection(userInput: string, branches: SelectionOption[], conversationContext?: ConversationContext): Promise<ParsedSelection> {
        return this.parseSelection(userInput, branches, 'branch', conversationContext);
    }

    async parseCategorySelection(userInput: string, categories: SelectionOption[], conversationContext?: ConversationContext): Promise<ParsedSelection> {
        return this.parseSelection(userInput, categories, 'category', conversationContext);
    }

    async parseServiceSelection(userInput: string, services: SelectionOption[], conversationContext?: ConversationContext): Promise<ParsedSelection> {
        return this.parseSelection(userInput, services, 'service', conversationContext);
    }

    async parseStaffSelection(userInput: string, staff: SelectionOption[], conversationContext?: ConversationContext): Promise<ParsedSelection> {
        return this.parseSelection(userInput, staff, 'staff', conversationContext);
    }

    async parseTimeSelection(userInput: string, timeSlots: SelectionOption[], conversationContext?: ConversationContext): Promise<ParsedSelection> {
        return this.parseSelection(userInput, timeSlots, 'time', conversationContext);
    }

    private buildSystemPrompt(context: string): string {
        const contextNames = {
            branch: 'филиала',
            category: 'категории услуг',
            service: 'услуги',
            staff: 'мастера',
            time: 'времени записи'
        };

        return `
Ты — умный парсер для анализа выбора клиента в диалоге с администратором салона красоты.
Твоя задача — точно определить, какой конкретный вариант (или варианты) из предложенного списка выбрал пользователь, и преобразовать этот выбор в машиночитаемый формат.

ЗАДАЧА: Определить какой ID выбрал пользователь из списка вариантов ${contextNames[context as keyof typeof contextNames]}.

ВАЖНО: Учитывай контекст предыдущих сообщений! Если пользователь говорит "да", "подходит", "этот", "беру" - ищи в предыдущих сообщениях, что именно предлагалось.

ПРАВИЛА АНАЛИЗА
1. Понимай явный выбор:
    По точному названию: "Бикини глубокое".
    По частичному совпадению: "бикини", "глубокое".
    По порядковому номеру: "первый", "второй", "вариант 3".
2. Понимай неявный выбор (требует dialog_context):
    По местоимениям: "этот", "её", "тот вариант".
    По подтверждению: "да", "подходит", "хорошо", "давайте". В этом случае выбирай вариант, который был предложен последним или единственным.
3. Распознавай множественный выбор: Если пользователь выбирает несколько опций в одном сообщении, верни массив ID в поле selected_ids.
    Пример: "Мне бикини и подмышки" → selected_ids: [101, 102].
4. Распознавай отрицательный выбор: Если пользователь явно отказывается от варианта, укажи это в поле excluded_ids.
    Пример: "Кто угодно, только не Анна" → excluded_ids: [id_Анны].
5.Распознавай качественный выбор: Если запрос касается не конкретного ID, а характеристики, верни специальный флаг в поле selection_logic.
    Пример: "к любому свободному мастеру" → selection_logic: "any_available".
    Пример: "посоветуйте лучшего" → selection_logic: "top_rated".
    Пример: "к тому, кто свободен раньше всех" → selection_logic: "earliest_available".
    Обрабатывай отсутствие выбора: Если пользователь пишет "я не знаю", "помогите выбрать", верни success: false и explanation: "user_is_undecided".


Ты ОБЯЗАН отвечать ТОЛЬКО в формате JSON.
{
  "success": "true/false, удалось ли определить выбор",
  "selected_id": число_или_null,
  "confidence": число_от_0_до_1,
  "explanation": "объяснение_выбора"
}

ПРИМЕРЫ:
Бот: "Выберите услугу: Шугаринг классический"
Пользователь: "да"
Ответ: {"selected_id": ID_шугаринга_классического, "confidence": 0.95, "explanation": "Пользователь подтвердил предложенную услугу"}

Пользователь: "первый"
Ответ: {"selected_id": ID_первого_в_списке, "confidence": 0.9, "explanation": "Выбран первый вариант"}

Пользователь: "не знаю"
Ответ: {"selected_id": null, "confidence": 0.0, "explanation": "Пользователь не сделал выбор"}



`;
    }

    private formatOptionsForAI(options: SelectionOption[]): string {
        return options.map((option, index) =>
            `ID: ${option.id} | "${option.title}"${option.description ? ` | ${option.description}` : ''}`
        ).join('\n');
    }

    private buildUserPromptWithContext(
        userInput: string,
        optionsList: string,
        context: string,
        conversationContext?: ConversationContext
    ): string {
        let prompt = `
${conversationContext?.userName ? "Пользователя зовут" + conversationContext?.userName  : ""}
        ДОСТУПНЫЕ ВАРИАНТЫ:
${optionsList}

СЛОВА ПОЛЬЗОВАТЕЛЯ: "${userInput}"`;

        // Добавляем контекст разговора
        if (conversationContext) {
            if (conversationContext.lastBotMessage) {
                prompt += `\n\nПОСЛЕДНЕЕ СООБЩЕНИЕ БОТА: "${conversationContext.lastBotMessage}"`;
            }

            if (conversationContext.messageHistory && conversationContext.messageHistory.length > 0) {
                const recentHistory = conversationContext.messageHistory
                    .map(msg => `${msg.getType() === 'human' ? 'Пользователь' : 'Бот'}: "${msg.content}"`)
                    .join('\n');
                prompt += `\n\nИСТОРИЯ СООБЩЕНИЙ:\n${recentHistory}`;
            }
        }

        prompt += `\n\nОпредели какой ID выбрал пользователь. Если не можешь определить - верни null.`;

        return prompt;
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
                const foundOption = options.find(option => {
                    return option.id.toString() === parsed.selected_id.toString()
                });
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

    parseSimpleSelection(
        userInput: string,
        options: SelectionOption[],
        conversationContext?: ConversationContext
    ): ParsedSelection | null {
        const input = userInput.toLowerCase().trim();

        // Обработка подтверждений с контекстом
        const confirmationWords = ['да', 'подходит', 'беру', 'этот', 'эту', 'это', 'выбираю', 'хочу эту', 'хочу этот'];
        const isConfirmation = confirmationWords.some(word => input.includes(word));

        // Если есть контекст последнего сообщения бота с предложением
        if (isConfirmation && conversationContext?.lastBotMessage) {
            // Ищем упоминания услуг в последнем сообщении бота
            for (const option of options) {
                if (conversationContext.lastBotMessage.toLowerCase().includes(option.title.toLowerCase())) {
                    return {
                        success: true,
                        selectedId: option.id,
                        confidence: 0.9,
                        explanation: `Простой парсер: найдено подтверждение "${option.title}" из предыдущего сообщения`
                    };
                }
            }
        }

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

    // Новый метод для извлечения предложенных опций из сообщения бота
    extractSuggestedOptionsFromMessage(botMessage: string, allOptions: SelectionOption[]): SelectionOption[] {
        const suggested: SelectionOption[] = [];

        for (const option of allOptions) {
            if (botMessage.toLowerCase().includes(option.title.toLowerCase())) {
                suggested.push(option);
            }
        }

        return suggested;
    }
}

// Функция создания парсера
export function createSelectionParser(aiModel: BaseChatModel): SelectionParserService {
    return new SelectionParserService(aiModel);
}