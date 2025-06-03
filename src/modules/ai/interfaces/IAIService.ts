import {IAIResponse} from "./IAIResponse";

export interface IAIService {
    /**
     * Отправляет текстовый запрос (prompt) в LLM и возвращает результат.
     * @param prompt — строка-промпт для модели
     */
    sendTextPrompt(prompt: string): Promise<IAIResponse>;
}