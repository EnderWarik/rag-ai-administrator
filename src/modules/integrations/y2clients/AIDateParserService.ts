import { BaseChatModel } from '@langchain/core/dist/language_models/chat_models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { Logger } from '@/modules/logger/Logger';
import { LoggerFactory } from '@/modules/logger/LoggerFactory';
import {ConversationContext} from "@/modules/integrations/SelectionParserService";

export interface ParsedDate {
    success: boolean;
    date?: Date;
    confidence: number;
    explanation?: string;
    error?: string;
    originalInput: string;
}

export interface ParsedDateTime {
    success: boolean;
    datetime?: string; // ISO строка с временной зоной
    date?: Date;
    time?: string; // HH:MM:SS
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

    async parseDateAndTime(userInput: string, conversationContext: ConversationContext, availblecontext?: string, currentBookingDateTime?: string): Promise<ParsedDateTime> {
        try {
            this.logger.debug(`Парсинг даты и времени ИИ: "${userInput}"`);

            let info = ""
            if (conversationContext) {
                if (conversationContext.lastBotMessage) {
                    info += `\n\nПОСЛЕДНЕЕ СООБЩЕНИЕ БОТА: "${conversationContext.lastBotMessage}"`;
                }

                if (conversationContext.messageHistory && conversationContext.messageHistory.length > 0) {
                    const recentHistory = conversationContext.messageHistory
                        .map(msg => `${msg.getType() === 'human' ? 'Пользователь' : 'Бот'}: "${msg.content}"`)
                        .join('\n');
                    info += `\n\nИСТОРИЯ СООБЩЕНИЙ:\n${recentHistory}`;
                }
            }

            if(availblecontext){
                info += `ДОСТУПНЫЕ СЛОТЫ ДЛЯ ЗАПИСИ ${availblecontext}`
            }

            const aiResult = await this.parseWithAIDateTime(userInput, info, currentBookingDateTime);

            return aiResult;

        } catch (error) {
            this.logger.error('Ошибка парсинга даты и времени', error as Error);
            return {
                success: false,
                confidence: 0,
                error: `Ошибка обработки даты и времени: ${error}`,
                originalInput: userInput
            };
        }
    }
    private async parseWithAIDateTime(userInput: string, addInfo: string, currentBookingDateTime?: string): Promise<ParsedDateTime> {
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

        let systemPrompt = `Ты - специализированный парсер дат и времени для системы записи.

ЗАДАЧА: Преобразовать пользовательский ввод в конкретную дату и время.

СЕГОДНЯ: ${today.toLocaleDateString('ru-RU', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}

${currentInfo}

ПРАВИЛА:
1. Понимай естественные выражения: "завтра в 15:30", "послезавтра", "сегодня в 14:00"
2. Понимай дни недели с временем: "понедельник в 16:00", "во вторник в 9:30"
3. Понимай даты с временем: "25 июня в 14:30", "15 марта в 10:00"
4. Если только время указано: "в 15:30", "14:00" - используй текущую дату записи или сегодня
5. Если только дата указана: "завтра", "понедельник" - сохрани время текущей записи или 12:00
6. Учитывай опечатки и разговорные формы
7. Если дата в прошлом - интерпретируй как следующий год или следующую неделю
8. Если есть список доступных для записи слотов, то учитывай их в определении времени. И если выбранная дата и время не является доступной, верни date: null, time: null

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

        systemPrompt +- addInfo
        const response = await this.aiModel.invoke([
            new SystemMessage(systemPrompt),
            new HumanMessage(userPrompt)
        ]);

        return this.parseAIDateTimeResponse(response.content as string, userInput);
    }

    // Парсинг ответа ИИ для даты и времени
    private parseAIDateTimeResponse(response: string, originalInput: string): ParsedDateTime {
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
                if(parsed.date) {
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

        } catch (error) {
            this.logger.error('Ошибка парсинга ответа AI для даты и времени', error as Error);
            return this.fallbackDateTimeParse(response, originalInput);
        }
    }

    // Фолбэк парсинг для даты и времени
    private fallbackDateTimeParse(response: string, originalInput: string): ParsedDateTime {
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


    private async parseWithAI(userInput: string, additionalInfo: string): Promise<ParsedDate> {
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

        systemPrompt += additionalInfo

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