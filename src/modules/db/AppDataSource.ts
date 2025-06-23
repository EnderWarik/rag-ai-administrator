import {DataSource} from 'typeorm';
import {Conversation} from "@/modules/db/entities/Conversation";
import {Summary} from "@/modules/db/entities/Summary";
import * as dotenv from "dotenv";
import {User} from "@/modules/db/entities/User";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {BookingContext} from "@/modules/db/entities/BookingContext";

dotenv.config();

export const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env.PG_HOST,
    port: +(process.env.PG_PORT!),
    username: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
    database: process.env.PG_DB,

    entities: [Conversation, Summary, User, BookingContext],
    //todo: не работает на проде
    migrations: ['src/modules/db/migrations/*.ts'],
    synchronize: false,
    logging: false,
});

export async function initDataSource(): Promise<void> {
    const logger = LoggerFactory.create("AppDataSource");
    try {
        await AppDataSource.initialize()
        logger.info("Подключение к бд успешно")
    } catch (error) {
        logger.error("Ошибка подключения к бд", error as Error);
        throw error;
    }
}