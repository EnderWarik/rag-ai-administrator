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
exports.MemoryExtractor = void 0;
const messages_1 = require("@langchain/core/messages");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class MemoryExtractor {
    constructor(model) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.model = model;
    }
    extractMemories(messages, userId, platform) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const conversationText = messages.join('\n');
                //todo: вынести в настройки
                const systemPrompt = `Ты - эксперт по извлечению ключевой информации из разговоров.
            
Твоя задача - найти и извлечь важные факты о пользователе из разговора.

ИЗВЛЕКАЙ ТОЛЬКО:
- Личную информацию (имя, возраст, профессия, хобби)
- Предпочтения (любимые услуги, время записи, мастера)
- Важные события (дни рождения, особые случаи)
- Контактную информацию
- Жалобы или особые требования
- Медицинские ограничения или аллергии
- Место жительсва

НЕ ИЗВЛЕКАЙ:
- Обычные вопросы о ценах или услугах
- Общие фразы вежливости
- Технические сообщения

НЕ ИСПОЛЬЗУЙ MARKDOWN РАЗМЕТКУ ДЛЯ ОТВЕТА, ТОЛЬКО ФОРМАТ JSON
Формат ответа: JSON массив объектов с полями:
{
  "fact": "конкретный факт о пользователе",
  "category": "personal|preferences|events|contact|complaints|medical",
  "importance": 1-10,
  "context": "контекст, в котором это было упомянуто"
}

Если важных фактов нет, верни пустой массив [].`;
                const response = yield this.model.invoke([
                    new messages_1.SystemMessage(systemPrompt),
                    new messages_1.HumanMessage(`Разговор:\n${conversationText}`)
                ]);
                const content = response.content;
                // this.logger.info("AI EXTRACT", response.content);
                try {
                    let cleanedContent = content.trim();
                    if (cleanedContent.startsWith("```json")) {
                        cleanedContent = cleanedContent.replace(/^```json/, '').replace(/```$/, '').trim();
                    }
                    const extractedFacts = JSON.parse(cleanedContent);
                    if (!Array.isArray(extractedFacts)) {
                        this.logger.warn('Memory extraction returned non-array result');
                        return [];
                    }
                    //todo: вынести в настройки числа
                    const memories = extractedFacts
                        .filter(fact => fact.importance >= 5)
                        .map(fact => ({
                        userId,
                        platform,
                        content: fact.fact,
                        extractedAt: new Date(),
                        metadata: {
                            category: fact.category,
                            importance: fact.importance,
                            context: fact.context
                        }
                    }));
                    this.logger.info(`Извлечено ${memories.length} воспоминаний для пользователя ${userId}`);
                    return memories;
                }
                catch (parseError) {
                    this.logger.error('Ошибка парсинга ответа извлечения памяти', parseError);
                    return [];
                }
            }
            catch (error) {
                this.logger.error('Ошибка извлечения воспоминаний', error);
                return [];
            }
        });
    }
}
exports.MemoryExtractor = MemoryExtractor;
