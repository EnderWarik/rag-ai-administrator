import {IMemoryConfig} from '../interfaces/IMemoryConfig';

export const createMemoryConfig = (): IMemoryConfig => ({
    shortTerm: {
        maxMessages: 100,
        summaryTrigger: 20, // Создавать summary после 20 сообщений
        dbPath: process.env.MEMORY_DB_PATH || './data/memory.db'
    },
    longTerm: {
        enabled: process.env.ENABLE_LONG_TERM_MEMORY === 'true',
        vectorDbUrl: process.env.QDRANT_URL,
        vectorDbApiKey: process.env.QDRANT_API_KEY,
        embeddingModel: 'text-embedding-3-small',
        maxMemories: 1000,
        extractionTrigger: 3 // Извлекать воспоминания каждые 3 сообщения
    },
    summary: {
        enabled: process.env.ENABLE_SUMMARY === 'true',
        maxLength: 200,
        model: 'gpt-3.5-turbo'
    }
});
