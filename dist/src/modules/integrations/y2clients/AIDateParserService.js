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
    // Существующий метод для парсинга только даты
    parseDate(userInput) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.logger.debug(`Парсинг даты: "${userInput}"`);
                const simpleResult = this.parseSimpleDate(userInput);
                if (simpleResult.success && simpleResult.confidence >= 0.8) {
                    return simpleResult;
                }
                this.logger.debug(`Парсинг даты ИИ: "${userInput}"`);
                const aiResult = yield this.parseWithAI(userInput);
                if (aiResult.success && aiResult.confidence > simpleResult.confidence) {
                    return aiResult;
                }
                return simpleResult.success ? simpleResult : aiResult;
            }
            catch (error) {
                this.logger.error('Ошибка парсинга даты', error);
                return {
                    success: false,
                    confidence: 0,
                    error: `Ошибка обработки даты: ${error}`,
                    originalInput: userInput
                };
            }
        });
    }
    // НОВЫЙ метод для парсинга даты и времени
    parseDateAndTime(userInput, currentBookingDateTime) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.logger.debug(`Парсинг даты и времени: "${userInput}"`);
                // Сначала пробуем простой парсинг
                const simpleResult = this.parseSimpleDateTime(userInput, currentBookingDateTime);
                if (simpleResult.success && simpleResult.confidence >= 0.8) {
                    return simpleResult;
                }
                // Если не получилось - используем ИИ
                this.logger.debug(`Парсинг даты и времени ИИ: "${userInput}"`);
                const aiResult = yield this.parseWithAIDateTime(userInput, currentBookingDateTime);
                if (aiResult.success && aiResult.confidence > simpleResult.confidence) {
                    return aiResult;
                }
                return simpleResult.success ? simpleResult : aiResult;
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
    // Простой парсинг даты и времени
    parseSimpleDateTime(input, currentBookingDateTime) {
        const today = new Date();
        today.setHours(3, 0, 0, 0);
        const normalizedInput = input.toLowerCase().trim();
        // Извлекаем время из ввода
        const timePattern = /\b(\d{1,2}):(\d{2})\b/;
        const timeMatch = input.match(timePattern);
        let extractedTime = null;
        if (timeMatch) {
            const hours = parseInt(timeMatch[1]);
            const minutes = parseInt(timeMatch[2]);
            if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
                extractedTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
            }
        }
        // Проверяем наличие даты
        const datePatterns = [
            /завтра/i,
            /послезавтра/i,
            /сегодня/i,
            /понедельник|вторник|среда|четверг|пятница|суббота|воскресенье/i,
            /\d{1,2}\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)/i,
            /\d{4}-\d{2}-\d{2}/
        ];
        const hasDateMention = datePatterns.some(pattern => pattern.test(input));
        let targetDate;
        let confidence = 0.9;
        if (hasDateMention) {
            // Парсим дату через существующий метод
            const dateResult = this.parseSimpleDate(input);
            if (dateResult.success && dateResult.date) {
                targetDate = dateResult.date;
            }
            else {
                return {
                    success: false,
                    confidence: 0,
                    error: "Не удалось распарсить дату",
                    originalInput: input
                };
            }
        }
        else if (extractedTime) {
            // Только время - используем текущую дату записи или сегодня
            if (currentBookingDateTime) {
                targetDate = new Date(currentBookingDateTime.split('T')[0] + 'T00:00:00');
            }
            else {
                targetDate = today;
            }
        }
        else {
            return {
                success: false,
                confidence: 0,
                error: "Не найдено ни дата ни время",
                originalInput: input
            };
        }
        // Определяем время
        let finalTime;
        if (extractedTime) {
            finalTime = extractedTime;
        }
        else if (currentBookingDateTime) {
            // Только дата без времени - оставляем текущее время записи
            finalTime = currentBookingDateTime.split('T')[1];
            confidence = 0.8; // Меньше уверенности так как время не указано
        }
        else {
            // Нет текущего времени - используем 12:00 по умолчанию
            finalTime = "12:00:00";
            confidence = 0.5;
        }
        // Составляем финальную дату-время
        const isoDate = targetDate.toISOString().split('T')[0];
        const finalDateTime = `${isoDate}T${finalTime}+03:00`;
        return {
            success: true,
            datetime: finalDateTime,
            date: targetDate,
            time: finalTime,
            confidence: confidence,
            explanation: `Простой парсер: дата ${isoDate}, время ${finalTime}`,
            originalInput: input
        };
    }
    // ИИ парсинг даты и времени
    parseWithAIDateTime(userInput, currentBookingDateTime) {
        return __awaiter(this, void 0, void 0, function* () {
            const today = new Date();
            today.setUTCHours(3, 0, 0, 0);
            const currentInfo = currentBookingDateTime ?
                `\nТЕКУЩАЯ ЗАПИСЬ: ${new Date(currentBookingDateTime).toLocaleDateString('ru-RU', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                })}` : '';
            const systemPrompt = `Ты - специализированный парсер дат и времени для системы записи.

ЗАДАЧА: Преобразовать пользовательский ввод в конкретную дату и время.

СЕГОДНЯ: ${today.toLocaleDateString('ru-RU', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}${currentInfo}

ПРАВИЛА:
1. Понимай естественные выражения: "завтра в 15:30", "послезавтра", "сегодня в 14:00"
2. Понимай дни недели с временем: "понедельник в 16:00", "во вторник в 9:30"
3. Понимай даты с временем: "25 июня в 14:30", "15 марта в 10:00"
4. Если только время указано: "в 15:30", "14:00" - используй текущую дату записи или сегодня
5. Если только дата указана: "завтра", "понедельник" - сохрани время текущей записи или 12:00
6. Учитывай опечатки и разговорные формы
7. Если дата в прошлом - интерпретируй как следующий год или следующую неделю

ФОРМАТ ОТВЕТА (СТРОГО JSON):
{
  "success": true/false,
  "date": "YYYY-MM-DD" или null,
  "time": "HH:MM:SS" или null,
  "confidence": число_от_0_до_1,
  "explanation": "объяснение_выбора"
}

ПРИМЕРЫ:
Пользователь: "завтра в 15:30"
Ответ: {"success": true, "date": "2025-06-26", "time": "15:30:00", "confidence": 0.95, "explanation": "Завтра в 15:30"}

Пользователь: "в 14:00"
Ответ: {"success": true, "date": "${today.toISOString().split('T')[0]}", "time": "14:00:00", "confidence": 0.9, "explanation": "Сегодня в 14:00"}

Пользователь: "понедельник"
Ответ: {"success": true, "date": "YYYY-MM-DD", "time": "12:00:00", "confidence": 0.8, "explanation": "Понедельник, время по умолчанию"}`;
            const userPrompt = `ПОЛЬЗОВАТЕЛЬСКИЙ ВВОД: "${userInput}"

Определи какую дату и время имел в виду пользователь.`;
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
            if (typeof parsed.confidence !== 'number' || parsed.confidence < 0 || parsed.confidence > 1) {
                throw new Error('Неверное значение confidence');
            }
            if (parsed.success && parsed.date && parsed.time) {
                // Создаем Date объект
                const [year, month, day] = parsed.date.split('-').map(Number);
                const date = new Date();
                date.setFullYear(year, month - 1, day);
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
    // Существующие методы остаются без изменений...
    parseSimpleDate(input) {
        const today = new Date();
        today.setHours(3, 0, 0, 0);
        const normalizedInput = input.toLowerCase().trim();
        const isoDateMatch = input.match(/^\d{4}-\d{2}-\d{2}$/);
        if (isoDateMatch) {
            const date = new Date(input + 'T00:00:00');
            return {
                success: true,
                date,
                confidence: 1.0,
                explanation: "Простой парсер: ISO формат даты",
                originalInput: input
            };
        }
        if (normalizedInput.includes('сегодня')) {
            return {
                success: true,
                date: today,
                confidence: 0.95,
                explanation: "Простой парсер: сегодня",
                originalInput: input
            };
        }
        if (normalizedInput.includes('завтра')) {
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            return {
                success: true,
                date: tomorrow,
                confidence: 0.95,
                explanation: "Простой парсер: завтра",
                originalInput: input
            };
        }
        if (normalizedInput.includes('послезавтра')) {
            const dayAfterTomorrow = new Date(today);
            dayAfterTomorrow.setDate(today.getDate() + 2);
            return {
                success: true,
                date: dayAfterTomorrow,
                confidence: 0.95,
                explanation: "Простой парсер: послезавтра",
                originalInput: input
            };
        }
        const weekDays = {
            'понедельник': 1, 'вторник': 2, 'среда': 3, 'четверг': 4,
            'пятница': 5, 'суббота': 6, 'воскресенье': 0
        };
        for (const [dayName, dayNumber] of Object.entries(weekDays)) {
            if (normalizedInput.includes(dayName)) {
                const targetDate = new Date(today);
                const currentDay = today.getDay();
                let daysToAdd = dayNumber - currentDay;
                if (daysToAdd <= 0) {
                    daysToAdd += 7;
                }
                targetDate.setDate(today.getDate() + daysToAdd);
                return {
                    success: true,
                    date: targetDate,
                    confidence: 0.9,
                    explanation: `Простой парсер: день недели "${dayName}"`,
                    originalInput: input
                };
            }
        }
        const months = {
            'января': 0, 'февраля': 1, 'марта': 2, 'апреля': 3,
            'мая': 4, 'июня': 5, 'июля': 6, 'августа': 7,
            'сентября': 8, 'октября': 9, 'ноября': 10, 'декабря': 11
        };
        const monthMatch = normalizedInput.match(/(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)/);
        if (monthMatch) {
            const day = parseInt(monthMatch[1]);
            const monthIndex = months[monthMatch[2]];
            const targetDate = new Date(today.getFullYear(), monthIndex, day);
            targetDate.setHours(3, 0, 0, 0);
            if (targetDate < today) {
                targetDate.setFullYear(today.getFullYear() + 1);
            }
            return {
                success: true,
                date: targetDate,
                confidence: 0.9,
                explanation: `Простой парсер: дата "${day} ${monthMatch[2]}"`,
                originalInput: input
            };
        }
        return {
            success: false,
            confidence: 0,
            error: "Простой парсер не смог определить дату",
            originalInput: input
        };
    }
    parseWithAI(userInput) {
        return __awaiter(this, void 0, void 0, function* () {
            const today = new Date();
            today.setUTCHours(3, 0, 0, 0);
            const systemPrompt = `Ты - специализированный парсер дат для системы записи.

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
