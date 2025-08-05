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
exports.SlotAvailabilityService = void 0;
const messages_1 = require("@langchain/core/messages");
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
class SlotAvailabilityService {
    constructor(aiModel) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.aiModel = aiModel;
    }
    checkSlotAvailability(userInput, availableSlots, date) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                this.logger.debug(`Проверка доступности слота: "${userInput}" для ${availableSlots.length} слотов`);
                const aiResult = yield this.checkWithAI(userInput, availableSlots, date);
                return aiResult;
            }
            catch (error) {
                this.logger.error('Ошибка проверки доступности слота', error);
                return {
                    success: false,
                    isAvailable: false,
                    confidence: 0,
                    error: `Ошибка проверки доступности: ${error}`,
                    originalInput: userInput
                };
            }
        });
    }
    checkWithAI(userInput, availableSlots, date) {
        return __awaiter(this, void 0, void 0, function* () {
            const slotsString = availableSlots.join(', ');
            const dateInfo = date ? `на дату ${date}` : '';
            const systemPrompt = `
        Ты — высокоточный анализатор доступности временных слотов.
Твоя задача — определить, можно ли записать клиента на запрашиваемое им время, учитывая список доступных слотов и длительность процедуры.


ЗАДАЧА: Определить доступно ли запрашиваемое пользователем время среди предложенных слотов.

ПРАВИЛА:
1. ТОЧНОЕ СОВПАДЕНИЕ: Если запрашиваемое время точно совпадает с доступным слотом - isAvailable: true, exactMatch: true
2. НЕТ СОВПАДЕНИЙ: Если запрашиваемое время недоступно - isAvailable: false
3. ПОНИМАЙ ЕСТЕСТВЕННЫЕ ВЫРАЖЕНИЯ: "в 14", "после обеда", "утром", "к двум часам"
4. УЧИТЫВАЙ ОПЕЧАТКИ: "в 1400" = "в 14:00", "к 15.30" = "к 15:30", "14 30 = 14:30"
5. ПРЕДЛАГАЙ АЛЬТЕРНАТИВЫ: Если точного времени нет, найди 2-3 ближайших доступных слота
6. Если клиент говорит "около двух" или "в районе 14", найди первый доступный временной блок, начиная с 14:00.


Ты ОБЯЗАН отвечать ТОЛЬКО в формате JSON.
ФОРМАТ ОТВЕТА (СТРОГО JSON):
{
 "success": true/false,
 "isAvailable": true/false,
 "requestedTime": "HH:MM" или null,
 "exactMatch": true/false,
 "alternativeSlots": ["HH:MM", "HH:MM"] или [],
 "confidence": число_от_0_до_1,
 "explanation": "объяснение_решения"
}

ПРИМЕРЫ:
Пользователь: "в 14:30"
Доступные слоты: ["14:00", "14:30", "15:00"]
Ответ: {"success": true, "isAvailable": true, "requestedTime": "14:30", "exactMatch": true, "alternativeSlots": [], "confidence": 1.0, "explanation": "Время 14:30 точно доступно"}

Пользователь: "около 15:00"
Доступные слоты: ["14:45", "15:15", "16:00"]
Ответ: {"success": true, "isAvailable": true, "requestedTime": "15:00", "exactMatch": false, "alternativeSlots": ["14:45", "15:15"], "confidence": 0.9, "explanation": "Точно 15:00 нет, но есть близкие варианты"}

Пользователь: "утром"
Доступные слоты: ["10:00", "11:30", "14:00"]
Ответ: {"success": true, "isAvailable": true, "requestedTime": "10:00", "exactMatch": false, "alternativeSlots": ["10:00", "11:30"], "confidence": 0.8, "explanation": "Утром доступны слоты 10:00 и 11:30"}

Пользователь: "14:30"
available_slots: ["14:30", "14:45", "15:15", "15:30"]
Результат: Недоступно. Потому что для процедуры нужен непрерывный блок 14:30, 14:45, 15:00, 15:15, а слот "15:00" отсутствует.


ДОСТУПНЫЕ СЛОТЫ ${dateInfo}: ${slotsString}

`;
            const userPrompt = `ЗАПРОС ПОЛЬЗОВАТЕЛЯ: "${userInput}"

Проверь доступность запрашиваемого времени среди предложенных слотов.`;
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
            // Валидация обязательных полей
            if (typeof parsed.success !== 'boolean') {
                throw new Error('Отсутствует поле success');
            }
            if (typeof parsed.isAvailable !== 'boolean') {
                throw new Error('Отсутствует поле isAvailable');
            }
            if (typeof parsed.confidence !== 'number' || parsed.confidence < 0 || parsed.confidence > 1) {
                throw new Error('Неверное значение confidence');
            }
            return {
                success: parsed.success,
                isAvailable: parsed.isAvailable,
                requestedTime: parsed.requestedTime || undefined,
                exactMatch: parsed.exactMatch || false,
                alternativeSlots: Array.isArray(parsed.alternativeSlots) ? parsed.alternativeSlots : [],
                confidence: parsed.confidence,
                explanation: parsed.explanation || "Результат анализа AI",
                originalInput
            };
        }
        catch (error) {
            this.logger.error('Ошибка парсинга ответа AI для проверки слотов', error);
            return this.fallbackSlotCheck(response, originalInput);
        }
    }
    fallbackSlotCheck(response, originalInput) {
        // Простая проверка - ищем упоминания "доступно", "есть", "нет" и т.д.
        const positiveWords = ['доступно', 'есть', 'можно', 'свободно', 'available', 'true'];
        const negativeWords = ['недоступно', 'нет', 'занято', 'нельзя', 'unavailable', 'false'];
        const lowerResponse = response.toLowerCase();
        const hasPositive = positiveWords.some(word => lowerResponse.includes(word));
        const hasNegative = negativeWords.some(word => lowerResponse.includes(word));
        let isAvailable = false;
        let confidence = 0.3;
        if (hasPositive && !hasNegative) {
            isAvailable = true;
            confidence = 0.5;
        }
        else if (hasNegative && !hasPositive) {
            isAvailable = false;
            confidence = 0.5;
        }
        return {
            success: true,
            isAvailable,
            confidence,
            explanation: "Фолбэк: базовый анализ ключевых слов в ответе AI",
            originalInput
        };
    }
}
exports.SlotAvailabilityService = SlotAvailabilityService;
