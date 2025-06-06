// src/modules/memory/PostgresShortTermMemory.ts
import {IShortTermMemory} from './interfaces/IShortTermMemory';
import {Pool} from 'pg';
import {createLogger} from '@/modules/logger/composables/loggerHelpers';
import {Logger} from '@/modules/logger/Logger';

export class PostgresShortTermMemory implements IShortTermMemory {
    private logger: Logger;
    private pool: Pool;

    constructor(connectionConfig: {
        host: string;
        port: number;
        database: string;
        username: string;
        password: string;
        ssl?: boolean;
    }) {
        this.logger = createLogger('PostgresShortTermMemory');

        this.pool = new Pool({
            host: connectionConfig.host,
            port: connectionConfig.port,
            database: connectionConfig.database,
            user: connectionConfig.username,
            password: connectionConfig.password,
            ssl: connectionConfig.ssl ? {rejectUnauthorized: false} : false,
            max: 20, // Максимум подключений в пуле
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 2000,
        });

        this.initDatabase();
    }

    async saveConversation(
        userId: string,
        platform: string,
        messages: any[]
    ): Promise<void> {
        if (messages.length === 0) return;

        const client = await this.pool.connect();

        try {
            await client.query('BEGIN');

            const insertQuery = `
                INSERT INTO conversations (user_id, platform, message_type, content, metadata)
                VALUES ($1, $2, $3, $4, $5)
            `;

            for (const message of messages) {
                const messageType = message._getType() === 'human' ? 'human' : 'ai';
                const content = typeof message.content === 'string'
                    ? message.content
                    : JSON.stringify(message.content);

                const metadata = {
                    id: message.id,
                    additional_kwargs: message.additional_kwargs || {},
                    response_metadata: message.response_metadata || {}
                };

                await client.query(insertQuery, [
                    userId,
                    platform,
                    messageType,
                    content,
                    JSON.stringify(metadata)
                ]);
            }

            await client.query('COMMIT');

            this.logger.debug(`Сохранено ${messages.length} сообщений для ${userId}:${platform}`);

        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Ошибка сохранения разговора в PostgreSQL', error as Error);
            throw error;
        } finally {
            client.release();
        }
    }

    async getConversation(
        userId: string,
        platform: string,
        limit: number = 50
    ): Promise<any[]> {
        const client = await this.pool.connect();

        try {
            const query = `
                SELECT message_type, content, timestamp, metadata
                FROM conversations 
                WHERE user_id = $1 AND platform = $2
                ORDER BY timestamp DESC
                LIMIT $3
            `;

            const result = await client.query(query, [userId, platform, limit]);

            // Возвращаем в хронологическом порядке
            return result.rows.reverse();

        } catch (error) {
            this.logger.error('Ошибка получения разговора из PostgreSQL', error as Error);
            return [];
        } finally {
            client.release();
        }
    }

    async getSummary(userId: string, platform: string): Promise<string | null> {
        const client = await this.pool.connect();

        try {
            const query = `
                SELECT summary 
                FROM summaries 
                WHERE user_id = $1 AND platform = $2
            `;

            const result = await client.query(query, [userId, platform]);

            return result.rows[0]?.summary || null;

        } catch (error) {
            this.logger.error('Ошибка получения summary из PostgreSQL', error as Error);
            return null;
        } finally {
            client.release();
        }
    }

    async updateSummary(
        userId: string,
        platform: string,
        summary: string
    ): Promise<void> {
        const client = await this.pool.connect();

        try {
            await client.query('BEGIN');

            // Получаем количество сообщений
            const countQuery = `
                SELECT COUNT(*) as count 
                FROM conversations 
                WHERE user_id = $1 AND platform = $2
            `;

            const countResult = await client.query(countQuery, [userId, platform]);
            const messageCount = parseInt(countResult.rows[0].count);

            // Обновляем или создаем summary
            const upsertQuery = `
                INSERT INTO summaries (user_id, platform, summary, message_count, updated_at)
                VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
                ON CONFLICT (user_id, platform)
                DO UPDATE SET 
                    summary = EXCLUDED.summary,
                    message_count = EXCLUDED.message_count,
                    updated_at = EXCLUDED.updated_at
            `;

            await client.query(upsertQuery, [userId, platform, summary, messageCount]);

            await client.query('COMMIT');

            this.logger.debug(`Summary обновлен для ${userId}:${platform}`);

        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Ошибка обновления summary в PostgreSQL', error as Error);
            throw error;
        } finally {
            client.release();
        }
    }

    async clearOldMessages(
        userId: string,
        platform: string,
        keepLast: number
    ): Promise<void> {
        const client = await this.pool.connect();

        try {
            const deleteQuery = `
                DELETE FROM conversations 
                WHERE user_id = $1 AND platform = $2
                AND id NOT IN (
                    SELECT id FROM conversations 
                    WHERE user_id = $1 AND platform = $2
                    ORDER BY timestamp DESC 
                    LIMIT $3
                )
            `;

            const result = await client.query(deleteQuery, [userId, platform, keepLast]);

            this.logger.debug(
                `Очищено ${result.rowCount} старых сообщений для ${userId}:${platform}, оставлено ${keepLast}`
            );

        } catch (error) {
            this.logger.error('Ошибка очистки старых сообщений в PostgreSQL', error as Error);
            throw error;
        } finally {
            client.release();
        }
    }

    async getUserStats(userId: string, platform: string): Promise<{
        totalMessages: number;
        firstMessageDate: Date | null;
        lastMessageDate: Date | null;
        hasSummary: boolean;
    }> {
        const client = await this.pool.connect();

        try {
            const statsQuery = `
                SELECT 
                    COUNT(*) as total_messages,
                    MIN(timestamp) as first_message,
                    MAX(timestamp) as last_message
                FROM conversations 
                WHERE user_id = $1 AND platform = $2
            `;

            const summaryQuery = `
                SELECT EXISTS(
                    SELECT 1 FROM summaries 
                    WHERE user_id = $1 AND platform = $2
                ) as has_summary
            `;

            const [statsResult, summaryResult] = await Promise.all([
                client.query(statsQuery, [userId, platform]),
                client.query(summaryQuery, [userId, platform])
            ]);

            const stats = statsResult.rows[0];
            const summary = summaryResult.rows[0];

            return {
                totalMessages: parseInt(stats.total_messages),
                firstMessageDate: stats.first_message,
                lastMessageDate: stats.last_message,
                hasSummary: summary.has_summary
            };

        } catch (error) {
            this.logger.error('Ошибка получения статистики пользователя', error as Error);
            return {
                totalMessages: 0,
                firstMessageDate: null,
                lastMessageDate: null,
                hasSummary: false
            };
        } finally {
            client.release();
        }
    }

    // Полнотекстовый поиск по сообщениям (бонус функция)
    async searchMessages(
        userId: string,
        platform: string,
        searchQuery: string,
        limit: number = 10
    ): Promise<any[]> {
        const client = await this.pool.connect();

        try {
            const query = `
                SELECT message_type, content, timestamp, metadata,
                       ts_rank(to_tsvector('russian', content), plainto_tsquery('russian', $3)) as rank
                FROM conversations 
                WHERE user_id = $1 AND platform = $2
                AND to_tsvector('russian', content) @@ plainto_tsquery('russian', $3)
                ORDER BY rank DESC, timestamp DESC
                LIMIT $4
            `;

            const result = await client.query(query, [userId, platform, searchQuery, limit]);

            return result.rows;

        } catch (error) {
            this.logger.error('Ошибка поиска сообщений в PostgreSQL', error as Error);
            return [];
        } finally {
            client.release();
        }
    }

    async close(): Promise<void> {
        try {
            await this.pool.end();
            this.logger.info('PostgreSQL пул соединений закрыт');
        } catch (error) {
            this.logger.error('Ошибка закрытия PostgreSQL пула', error as Error);
            throw error;
        }
    }

    // Утилита для очистки всех данных пользователя (GDPR compliance)
    async deleteAllUserData(userId: string, platform?: string): Promise<void> {
        const client = await this.pool.connect();

        try {
            await client.query('BEGIN');

            const whereClause = platform
                ? 'user_id = $1 AND platform = $2'
                : 'user_id = $1';
            const params = platform ? [userId, platform] : [userId];

            // Удаляем сообщения
            await client.query(
                `DELETE FROM conversations WHERE ${whereClause}`,
                params
            );

            // Удаляем сводки
            await client.query(
                `DELETE FROM summaries WHERE ${whereClause}`,
                params
            );

            await client.query('COMMIT');

            this.logger.info(`Удалены все данные пользователя ${userId}${platform ? `:${platform}` : ''}`);

        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Ошибка удаления данных пользователя', error as Error);
            throw error;
        } finally {
            client.release();
        }
    }

    private async initDatabase(): Promise<void> {
        try {
            await this.createTables();
            this.logger.info('PostgreSQL соединение установлено и таблицы созданы');
        } catch (error) {
            this.logger.error('Ошибка инициализации PostgreSQL', error as Error);
            throw error;
        }
    }

    private async createTables(): Promise<void> {
        const client = await this.pool.connect();

        try {
            // Создаем таблицу для разговоров
            await client.query(`
                CREATE TABLE IF NOT EXISTS conversations (
                    id SERIAL PRIMARY KEY,
                    user_id VARCHAR(255) NOT NULL,
                    platform VARCHAR(100) NOT NULL,
                    message_type VARCHAR(20) NOT NULL, -- 'human' | 'ai'
                    content TEXT NOT NULL,
                    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                    metadata JSONB DEFAULT '{}'
                )
            `);

            // Создаем таблицу для сводок
            await client.query(`
                CREATE TABLE IF NOT EXISTS summaries (
                    id SERIAL PRIMARY KEY,
                    user_id VARCHAR(255) NOT NULL,
                    platform VARCHAR(100) NOT NULL,
                    summary TEXT NOT NULL,
                    message_count INTEGER NOT NULL DEFAULT 0,
                    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(user_id, platform)
                )
            `);

            // Создаем индексы для оптимизации запросов
            await client.query(`
                CREATE INDEX IF NOT EXISTS idx_conversations_user_platform_timestamp 
                ON conversations(user_id, platform, timestamp DESC)
            `);

            await client.query(`
                CREATE INDEX IF NOT EXISTS idx_summaries_user_platform 
                ON summaries(user_id, platform)
            `);

            // Индекс для полнотекстового поиска (опционально)
            await client.query(`
                CREATE INDEX IF NOT EXISTS idx_conversations_content_search 
                ON conversations USING gin(to_tsvector('russian', content))
            `);

            this.logger.debug('Таблицы PostgreSQL созданы успешно');

        } catch (error) {
            this.logger.error('Ошибка создания таблиц PostgreSQL', error as Error);
            throw error;
        } finally {
            client.release();
        }
    }
}