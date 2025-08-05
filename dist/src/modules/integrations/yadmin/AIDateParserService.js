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
exports.AIDateParserService = void 0;
const messages_1 = require("@langchain/core/messages");
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
class AIDateParserService {
    constructor(aiModel) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.aiModel = aiModel;
    }
    parseDateAndTime(userInput, conversationContext, availblecontext, currentBookingDateTime) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.logger.debug(`Парсинг даты и времени ИИ: "${userInput}"`);
                let info = "";
                if (conversationContext) {
                    if (conversationContext.lastBotMessage) {
                        info += `\n\nПОСЛЕДНЕЕ СООБЩЕНИЕ БОТА: "${conversationContext.lastBotMessage}"`;
                    }
                    console.log(!!conversationContext.lastBotMessage, conversationContext.messageHistory.length);
                    if (conversationContext.messageHistory && conversationContext.messageHistory.length > 0) {
                        const recentHistory = conversationContext.messageHistory
                            .map(msg => `${msg.getType() === 'human' ? 'Пользователь' : 'Бот'}: "${msg.content}"`)
                            .join('\n');
                        info += `\n\nИСТОРИЯ СООБЩЕНИЙ:\n${recentHistory}`;
                    }
                }
                if (availblecontext) {
                    info += `ДОСТУПНЫЕ СЛОТЫ ДЛЯ ЗАПИСИ ${availblecontext}`;
                }
                console.log("result info", info);
                const aiResult = yield this.parseWithAIDateTime(userInput, info, currentBookingDateTime);
                return aiResult;
            }
            catch (error) {
                this.logger.error('Ошибка парсинга даты и времени', error);
                return {
                    success: false,
                    confidence: 0,
                    error: `Ошибка обработки даты и времени: ${error}`,
                    originalInput: userInput
                };
            }
        });
    }
    parseWithAIDateTime(userInput, addInfo, currentBookingDateTime) {
        return __awaiter(this, void 0, void 0, function* () {
            const today = new Date();
            today.setUTCHours(3, 0, 0, 0);
            const currentInfo = "ИНФОРМАЦИЯ О ТЕКУЩЕЙ ЗАПИСИ" + currentBookingDateTime;
            let systemPrompt = `
        
        Ты — умный парсер даты и времени для системы записи в салоны красоты.
Твоя задача — проанализировать текстовый запрос пользователя и преобразовать его в структурированные данные о дате и времени, учитывая доступные для записи слоты.

ЗАДАЧА: Преобразовать пользовательский ввод в конкретную дату и время.

СЕГОДНЯ: ${today.toLocaleDateString('ru-RU', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}

${currentInfo}
ПРАВИЛА:
1. Понимай абсолютные значения: "завтра в 15:30", "5 сентября в 11:00", "в понедельник в десять".
2. Обрабатывай неполные данные:
3. Если указано только время ("в 14:30"), используй дату из booking_context или current_datetime.
4. Если указана только дата ("завтра"), используй время из booking_context или установи нейтральное время (например, 12:00), если другого контекста нет.
5. Интерпретируй разговорные формы и исправляй опечатки ("в понидельник", "в 2 чса дня").
6. Распознавай общие временные рамки: "утром" (09:00-12:00), "днем" (12:00-17:00), "вечером" (17:00-21:00). В этом случае не возвращай конкретное время, а укажи диапазон в поле time_range.
7. Распознавай относительное время (если переданы branch_hours): "за час до закрытия", "сразу после открытия".
8. алидация по слотам: Если передан список available_slots, ты ОБЯЗАН проверить, что распознанное тобой время (time) доступно. Если оно недоступно, установи success: false и укажи причину в explanation.
9. Логика низкой уверенности: Если ты распознал дату/время, но с низкой уверенностью (confidence < 0.7), установи success: false, но заполни поля date и time своим лучшим предположением. В explanation укажи, что требуется уточнение.

ФОРМАТ ОТВЕТА
Ты ОБЯЗАН отвечать ТОЛЬКО в формате JSON.

{
  "success": true/false,
  "date": "YYYY-MM-DD" или null,
  "time": "HH:MM:SS" или null,
  "confidence": число_от_0_до_1,
  "explanation": "объяснение_выбора"
}

ПРИМЕРЫ:
Пользователь: "на 15 30"
Ответ: {"success": true, "date": "2025-06-26", "time": "15:30:00", "confidence": 0.95, "explanation": "Завтра в 15:30"}

Пользователь: "в 14:00"
Ответ: {"success": true, "date": "${today.toISOString().split('T')[0]}", "time": "14:00:00", "confidence": 0.9, "explanation": "Сегодня в 14:00"}

Пользователь: "понедельник"
Ответ: {"success": true, "date": "YYYY-MM-DD", "time": "12:00:00", "confidence": 0.8, "explanation": "Понедельник, время по умолчанию"}`;
            const userPrompt = `ПОЛЬЗОВАТЕЛЬСКИЙ ВВОД: "${userInput}"

Определи какую дату и время имел в виду пользователь.`;
            systemPrompt += addInfo;
            const response = yield this.aiModel.invoke([
                new messages_1.SystemMessage(systemPrompt),
                new messages_1.HumanMessage(userPrompt)
            ]);
            return this.parseAIDateTimeResponse(response.content, userInput);
        });
    }
    // Парсинг ответа ИИ для даты и времени
    parseAIDateTimeResponse(response, originalInput) {
        try {
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('JSON не найден в ответе');
            }
            const parsed = JSON.parse(jsonMatch[0]);
            // if (typeof parsed.confidence !== 'number' || parsed.confidence < 0 || parsed.confidence > 1) {
            //     throw new Error('Неверное значение confidence');
            // }
            if (parsed.success) {
                // Создаем Date объект
                const date = new Date();
                if (parsed.date) {
                    const [year, month, day] = parsed.date.split('-').map(Number);
                    date.setFullYear(year, month - 1, day);
                }
                date.setHours(3, 0, 0, 0);
                if (isNaN(date.getTime())) {
                    throw new Error('Некорректная дата от AI');
                }
                // Составляем ISO строку с временной зоной
                const finalDateTime = `${parsed.date}T${parsed.time}+03:00`;
                return {
                    success: true,
                    datetime: finalDateTime,
                    date: date,
                    time: parsed.time,
                    confidence: parsed.confidence,
                    explanation: parsed.explanation || "Дата и время определены AI",
                    originalInput
                };
            }
            return {
                success: false,
                confidence: parsed.confidence || 0,
                date: undefined,
                time: undefined,
                error: parsed.explanation || "AI не смог определить дату и время",
                originalInput
            };
        }
        catch (error) {
            this.logger.error('Ошибка парсинга ответа AI для даты и времени', error);
            return this.fallbackDateTimeParse(response, originalInput);
        }
    }
    // Фолбэк парсинг для даты и времени
    fallbackDateTimeParse(response, originalInput) {
        // Ищем дату в формате YYYY-MM-DD
        const dateMatch = response.match(/\d{4}-\d{2}-\d{2}/);
        // Ищем время в формате HH:MM:SS или HH:MM
        const timeMatch = response.match(/\d{1,2}:\d{2}(?::\d{2})?/);
        if (dateMatch && timeMatch) {
            let time = timeMatch[0];
            if (!time.includes(':00')) {
                time += ':00';
            }
            const finalDateTime = `${dateMatch[0]}T${time}+03:00`;
            const date = new Date(dateMatch[0] + 'T00:00:00');
            if (!isNaN(date.getTime())) {
                return {
                    success: true,
                    datetime: finalDateTime,
                    date: date,
                    time: time,
                    confidence: 0.5,
                    explanation: "Фолбэк: найдены дата и время в ответе AI",
                    originalInput
                };
            }
        }
        return {
            success: false,
            confidence: 0,
            error: "Не удалось определить дату и время",
            originalInput
        };
    }
    parseWithAI(userInput, additionalInfo) {
        return __awaiter(this, void 0, void 0, function* () {
            const today = new Date();
            today.setUTCHours(3, 0, 0, 0);
            let systemPrompt = `Ты - специализированный парсер дат для системы записи.

ЗАДАЧА: Преобразовать пользовательский ввод в конкретную дату.

СЕГОДНЯ: ${today.toLocaleDateString('ru-RU', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}

ПРАВИЛА:
1. Понимай естественные выражения: "завтра", "послезавтра", "сегодня"
2. Понимай дни недели: "понедельник", "во вторник", "в среду"
3. Понимай даты: "25 июня", "15 марта", "1 января"
4. Учитывай опечатки: "завтар" = "завтра", "понидельник" = "понедельник"
5. Понимай разговорные формы: "на завтра", "в следующий понедельник"
6. Если дата в прошлом - интерпретируй как следующий год или следующую неделю

ФОРМАТ ОТВЕТА (СТРОГО JSON):
{
  "success": true/false,
  "date": "YYYY-MM-DD" или null,
  "confidence": число_от_0_до_1,
  "explanation": "объяснение_выбора"
}

ПРИМЕРЫ:
Пользователь: "завтар"
Ответ: {"success": true, "date": "${new Date(today.getTime() + 86400000).toISOString().split('T')[0]}", "confidence": 0.9, "explanation": "Исправлена опечатка: завтар -> завтра"}

Пользователь: "в понидельник"
Ответ: {"success": true, "date": "YYYY-MM-DD", "confidence": 0.85, "explanation": "Исправлена опечатка и найден следующий понедельник"}

Пользователь: "25 июня"
Ответ: {"success": true, "date": "YYYY-06-25", "confidence": 0.95, "explanation": "Определена дата 25 июня текущего года"}`;
            const userPrompt = `ПОЛЬЗОВАТЕЛЬСКИЙ ВВОД: "${userInput}"

Определи какую дату имел в виду пользователь. Учитывай возможные опечатки и разговорные формы.`;
            systemPrompt += additionalInfo;
            const response = yield this.aiModel.invoke([
                new messages_1.SystemMessage(systemPrompt),
                new messages_1.HumanMessage(userPrompt)
            ]);
            return this.parseAIResponse(response.content, userInput);
        });
    }
    parseAIResponse(response, originalInput) {
        try {
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('JSON не найден в ответе');
            }
            const parsed = JSON.parse(jsonMatch[0]);
            if (typeof parsed.confidence !== 'number' || parsed.confidence < 0 || parsed.confidence > 1) {
                throw new Error('Неверное значение confidence');
            }
            if (parsed.success && parsed.date) {
                const [year, month, day] = parsed.date.split('-').map(Number);
                const date = new Date();
                date.setFullYear(year, month - 1, day);
                date.setHours(3, 0, 0, 0);
                if (isNaN(date.getTime())) {
                    throw new Error('Некорректная дата от AI');
                }
                return {
                    success: true,
                    date,
                    confidence: parsed.confidence,
                    explanation: parsed.explanation || "Дата определена AI",
                    originalInput
                };
            }
            return {
                success: false,
                confidence: parsed.confidence || 0,
                error: parsed.explanation || "AI не смог определить дату",
                originalInput
            };
        }
        catch (error) {
            this.logger.error('Ошибка парсинга ответа AI для даты', error);
            return this.fallbackDateParse(response, originalInput);
        }
    }
    fallbackDateParse(response, originalInput) {
        const dateMatch = response.match(/\d{4}-\d{2}-\d{2}/);
        if (dateMatch) {
            const date = new Date(dateMatch[0] + 'T00:00:00');
            if (!isNaN(date.getTime())) {
                return {
                    success: true,
                    date,
                    confidence: 0.5,
                    explanation: "Фолбэк: найдена дата в ответе AI",
                    originalInput
                };
            }
        }
        return {
            success: false,
            confidence: 0,
            error: "Не удалось определить дату",
            originalInput
        };
    }
}
exports.AIDateParserService = AIDateParserService;
