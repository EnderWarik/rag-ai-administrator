"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SelectionParserService = void 0;
exports.createSelectionParser = createSelectionParser;
const messages_1 = require("@langchain/core/messages");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class SelectionParserService {
    constructor(aiModel) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.aiModel = aiModel;
    }
    parseSelection(userInput, options, context, conversationContext) {
        return __awaiter(this, void 0, void 0, function* () {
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
                const response = yield this.aiModel.invoke([
                    new messages_1.SystemMessage(systemPrompt),
                    new messages_1.HumanMessage(userPrompt)
                ]);
                const result = this.parseAIResponse(response.content, options);
                this.logger.debug(`Результат парсинга: ${JSON.stringify(result)}`);
                return result;
            }
            catch (error) {
                this.logger.error('Ошибка парсинга выбора', error);
                return {
                    success: false,
                    confidence: 0,
                    error: `Ошибка обработки выбора: ${error}`
                };
            }
        });
    }
    parseBranchSelection(userInput, branches, conversationContext) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.parseSelection(userInput, branches, 'branch', conversationContext);
        });
    }
    parseCategorySelection(userInput, categories, conversationContext) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.parseSelection(userInput, categories, 'category', conversationContext);
        });
    }
    parseServiceSelection(userInput, services, conversationContext) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.parseSelection(userInput, services, 'service', conversationContext);
        });
    }
    parseStaffSelection(userInput, staff, conversationContext) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.parseSelection(userInput, staff, 'staff', conversationContext);
        });
    }
    parseTimeSelection(userInput, timeSlots, conversationContext) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.parseSelection(userInput, timeSlots, 'time', conversationContext);
        });
    }
    buildSystemPrompt(context) {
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

ЗАДАЧА: Определить какой ID выбрал пользователь из списка вариантов ${contextNames[context]}.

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
    formatOptionsForAI(options) {
        return options.map((option, index) => `ID: ${option.id} | "${option.title}"${option.description ? ` | ${option.description}` : ''}`).join('\n');
    }
    buildUserPromptWithContext(userInput, optionsList, context, conversationContext) {
        let prompt = `
${(conversationContext === null || conversationContext === void 0 ? void 0 : conversationContext.userName) ? "Пользователя зовут" + (conversationContext === null || conversationContext === void 0 ? void 0 : conversationContext.userName) : ""}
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
    parseAIResponse(response, options) {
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
                    return option.id.toString() === parsed.selected_id.toString();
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
        }
        catch (error) {
            this.logger.error('Ошибка парсинга ответа AI', error);
            // Фолбэк: пытаемся найти числа в ответе
            return this.fallbackParseResponse(response, options);
        }
    }
    fallbackParseResponse(response, options) {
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
    parseSimpleSelection(userInput, options, conversationContext) {
        const input = userInput.toLowerCase().trim();
        // Обработка подтверждений с контекстом
        const confirmationWords = ['да', 'подходит', 'беру', 'этот', 'эту', 'это', 'выбираю', 'хочу эту', 'хочу этот'];
        const isConfirmation = confirmationWords.some(word => input.includes(word));
        // Если есть контекст последнего сообщения бота с предложением
        if (isConfirmation && (conversationContext === null || conversationContext === void 0 ? void 0 : conversationContext.lastBotMessage)) {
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
            const intersection = optionWords.filter(word => word.length > 3 && inputWords.some(inputWord => inputWord.includes(word)));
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
    extractSuggestedOptionsFromMessage(botMessage, allOptions) {
        const suggested = [];
        for (const option of allOptions) {
            if (botMessage.toLowerCase().includes(option.title.toLowerCase())) {
                suggested.push(option);
            }
        }
        return suggested;
    }
}
exports.SelectionParserService = SelectionParserService;
// Функция создания парсера
function createSelectionParser(aiModel) {
    return new SelectionParserService(aiModel);
}
