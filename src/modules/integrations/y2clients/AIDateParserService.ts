import { BaseChatModel } from '@langchain/core/dist/language_models/chat_models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { Logger } from '@/modules/logger/Logger';
import { LoggerFactory } from '@/modules/logger/LoggerFactory';
import {DIContainer} from "@/modules/di/DIContainer";
import {JsonCacheService} from "@/modules/integrations/y2clients/sync-data/YClientsCacheService";
import {BookingContextService} from "@/modules/db/services/booking/BookingContextService";
import {YClientsAPI} from "@/modules/integrations/y2clients/YClientsAPI";
import {SelectionParserService} from "@/modules/integrations/SelectionParserService";

export interface ParsedDate {
    success: boolean;
    date?: Date;
    confidence: number;
    explanation?: string;
    error?: string;
    originalInput: string;
}

export class AIDateParserService {
    private logger: Logger;
    private aiModel: BaseChatModel;

    constructor(aiModel: BaseChatModel) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.aiModel = aiModel;
    }

    async parseDate(userInput: string): Promise<ParsedDate> {
        try {
            this.logger.debug(`Парсинг даты: "${userInput}"`);

            const simpleResult = this.parseSimpleDate(userInput);
            if (simpleResult.success && simpleResult.confidence >= 0.8) {
                return simpleResult;
            }

            const aiResult = await this.parseWithAI(userInput);

            if (aiResult.success && aiResult.confidence > simpleResult.confidence) {
                return aiResult;
            }

            return simpleResult.success ? simpleResult : aiResult;

        } catch (error) {
            this.logger.error('Ошибка парсинга даты', error as Error);
            return {
                success: false,
                confidence: 0,
                error: `Ошибка обработки даты: ${error}`,
                originalInput: userInput
            };
        }
    }

    private parseSimpleDate(input: string): ParsedDate {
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
            const monthIndex = months[monthMatch[2] as keyof typeof months];
            const targetDate = new Date(today.getFullYear(), monthIndex, day);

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

    private async parseWithAI(userInput: string): Promise<ParsedDate> {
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

        const response = await this.aiModel.invoke([
            new SystemMessage(systemPrompt),
            new HumanMessage(userPrompt)
        ]);

        return this.parseAIResponse(response.content as string, userInput);
    }

    private parseAIResponse(response: string, originalInput: string): ParsedDate {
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
                const date = new Date(parsed.date + 'T00:00:00');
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

        } catch (error) {
            this.logger.error('Ошибка парсинга ответа AI для даты', error as Error);

            return this.fallbackDateParse(response, originalInput);
        }
    }

    private fallbackDateParse(response: string, originalInput: string): ParsedDate {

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

