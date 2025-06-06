// import {IShortTermMemory} from './interfaces/IShortTermMemory';
// import {Database} from 'sqlite3';
// import {promisify} from 'util';
// import {createLogger} from '@/modules/logger/composables/loggerHelpers';
// import {Logger} from '@/modules/logger/Logger';
// import * as path from 'path';
// import * as fs from 'fs';
//
// export class ShortTermMemory implements IShortTermMemory {
//     private logger: Logger;
//     private db: Database;
//     private dbPath: string;
//
//     constructor(dbPath: string) {
//         this.logger = createLogger('ShortTermMemory');
//         this.dbPath = dbPath;
//         // this.initDatabase();
//     }
//
//     async saveConversation(
//         userId: string,
//         platform: string,
//         messages: any[]
//     ): Promise<void> {
//         const run = promisify(this.db.run.bind(this.db));
//
//         try {
//             const stmt = `
//                 INSERT INTO conversations (user_id, platform, message_type, content, metadata)
//                 VALUES (?, ?, ?, ?, ?)
//             `;
//
//             for (const message of messages) {
//                 const messageType = message._getType() === 'human' ? 'human' : 'ai';
//                 const content = typeof message.content === 'string'
//                     ? message.content
//                     : JSON.stringify(message.content);
//
//                 const metadata = JSON.stringify({
//                     id: message.id,
//                     additional_kwargs: message.additional_kwargs || {}
//                 });
//
//                 await run(stmt, [userId, platform, messageType, content, metadata]);
//             }
//
//             this.logger.debug(`Сохранено ${messages.length} сообщений для ${userId}`);
//         } catch (error) {
//             this.logger.error('Ошибка сохранения разговора', error as Error);
//             throw error;
//         }
//     }
//
//     async getConversation(
//         userId: string,
//         platform: string,
//         limit: number = 50
//     ): Promise<any[]> {
//         const all = promisify(this.db.all.bind(this.db));
//
//         try {
//             const stmt = `
//                 SELECT message_type, content, timestamp, metadata
//                 FROM conversations
//                 WHERE user_id = ? AND platform = ?
//                 ORDER BY timestamp DESC
//                 LIMIT ?
//             `;
//
//             const rows = await all(stmt, [userId, platform, limit]) as any[];
//
//             return rows.reverse(); // Возвращаем в хронологическом порядке
//         } catch (error) {
//             this.logger.error('Ошибка получения разговора', error as Error);
//             return [];
//         }
//     }
//
//     async getSummary(userId: string, platform: string): Promise<string | null> {
//         const get = promisify(this.db.get.bind(this.db));
//
//         try {
//             const stmt = `
//                 SELECT summary
//                 FROM summaries
//                 WHERE user_id = ? AND platform = ?
//             `;
//
//             const row = await get(stmt, [userId, platform]) as any;
//             return row?.summary || null;
//         } catch (error) {
//             this.logger.error('Ошибка получения summary', error as Error);
//             return null;
//         }
//     }
//
//     async updateSummary(
//         userId: string,
//         platform: string,
//         summary: string
//     ): Promise<void> {
//         const run = promisify(this.db.run.bind(this.db));
//
//         try {
//             const countStmt = `
//                 SELECT COUNT(*) as count
//                 FROM conversations
//                 WHERE user_id = ? AND platform = ?
//             `;
//
//             const get = promisify(this.db.get.bind(this.db));
//             const countResult = await get(countStmt, [userId, platform]) as any;
//             const messageCount = countResult.count;
//
//             const upsertStmt = `
//                 INSERT OR REPLACE INTO summaries
//                 (user_id, platform, summary, message_count, updated_at)
//                 VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
//             `;
//
//             await run(upsertStmt, [userId, platform, summary, messageCount]);
//             this.logger.debug(`Summary обновлен для ${userId}`);
//         } catch (error) {
//             this.logger.error('Ошибка обновления summary', error as Error);
//             throw error;
//         }
//     }
//
//     async clearOldMessages(
//         userId: string,
//         platform: string,
//         keepLast: number
//     ): Promise<void> {
//         const run = promisify(this.db.run.bind(this.db));
//
//         try {
//             const stmt = `
//                 DELETE FROM conversations
//                 WHERE user_id = ? AND platform = ?
//                 AND id NOT IN (
//                     SELECT id FROM conversations
//                     WHERE user_id = ? AND platform = ?
//                     ORDER BY timestamp DESC
//                     LIMIT ?
//                 )
//             `;
//
//             await run(stmt, [userId, platform, userId, platform, keepLast]);
//             this.logger.debug(`Очищены старые сообщения для ${userId}, оставлено ${keepLast}`);
//         } catch (error) {
//             this.logger.error('Ошибка очистки старых сообщений', error as Error);
//             throw error;
//         }
//     }
//
//     async close(): Promise<unknown> {
//         return new Promise<void>((resolve, reject) => {
//             this.db.close((err: Error | undefined) => {
//                 if (err) {
//                     this.logger.error('Ошибка закрытия SQLite', err);
//                     reject(err);
//                 } else {
//                     this.logger.info('SQLite соединение закрыто');
//                     resolve();
//                 }
//             });
//         });
//     }
//
//     private async initDatabase(): Promise<void> {
//         // Создаем директорию если не существует
//         const dir = path.dirname(this.dbPath);
//         if (!fs.existsSync(dir)) {
//             fs.mkdirSync(dir, {recursive: true});
//         }
//
//         this.db = new Database(this.dbPath, (err: Error | undefined) => {
//             if (err) {
//                 this.logger.error('Ошибка подключения к SQLite', err);
//             } else {
//                 this.logger.info(`Подключен к SQLite: ${this.dbPath}`);
//             }
//         });
//
//         await this.createTables();
//     }
//
//     private async createTables(): Promise<void> {
//         const createConversationsTable = `
//             CREATE TABLE IF NOT EXISTS conversations (
//                 id INTEGER PRIMARY KEY AUTOINCREMENT,
//                 user_id TEXT NOT NULL,
//                 platform TEXT NOT NULL,
//                 message_type TEXT NOT NULL, -- 'human' | 'ai'
//                 content TEXT NOT NULL,
//                 timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
//                 metadata TEXT -- JSON string
//             )
//         `;
//
//         const createSummariesTable = `
//             CREATE TABLE IF NOT EXISTS summaries (
//                 id INTEGER PRIMARY KEY AUTOINCREMENT,
//                 user_id TEXT NOT NULL,
//                 platform TEXT NOT NULL,
//                 summary TEXT NOT NULL,
//                 message_count INTEGER NOT NULL,
//                 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
//                 UNIQUE(user_id, platform)
//             )
//         `;
//
//         const createIndexes = `
//             CREATE INDEX IF NOT EXISTS idx_conversations_user
//             ON conversations(user_id, platform, timestamp);
//
//             CREATE INDEX IF NOT EXISTS idx_summaries_user
//             ON summaries(user_id, platform);
//         `;
//
//         const run = promisify(this.db.run.bind(this.db));
//
//         try {
//             await run(createConversationsTable);
//             await run(createSummariesTable);
//             await run(createIndexes);
//             this.logger.debug('Таблицы SQLite созданы успешно');
//         } catch (error) {
//             this.logger.error('Ошибка создания таблиц SQLite', error as Error);
//             throw error;
//         }
//     }
// }