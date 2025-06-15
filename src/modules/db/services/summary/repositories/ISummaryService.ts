import {Summary} from '@/modules/db/entities/Summary';

export interface ISummaryService {
    /**
     * Возвращает текст резюме для заданного пользователя или null,
     * если резюме не найдено.
     */
    getSummary(userId: string): Promise<string | null>;

    /**
     * Возвращает сущность Summary для заданного пользователя или null,
     * если резюме не найдено.
     */
    getSummaryData(userId: string): Promise<Summary | null>;

    /**
     * Создаёт новое резюме.
     * @param userId — идентификатор пользователя
     * @param platform — платформа (Telegram, Web и т.п.)
     * @param summary — текст резюме
     * @param messageCount — количество сообщений, на основе которых сформировано резюме
     */
    createSummary(
        userId: string,
        platform: string,
        summary: string,
        messageCount: number
    ): Promise<void>;

    /**
     * Обновляет текст резюме и количество сообщений для существующего пользователя.
     * Если записи нет — создаётся новая.
     */
    updateSummary(
        userId: string,
        summary: string,
        messageCount: number
    ): Promise<void>;

    /**
     * Проверяет, существует ли резюме для данного пользователя.
     */
    hasSummary(userId: string): Promise<boolean>;

    /**
     * Удаляет резюме пользователя.
     */
    deleteSummary(userId: string): Promise<void>;
}