import 'reflect-metadata';
import {DataSource} from 'typeorm';
import {Conversation} from "@/modules/db/entities/Conversation";
import {Summary} from "@/modules/db/entities/Summary";

export const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env.PG_HOST,
    port: +(process.env.PG_PORT!),
    username: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
    database: process.env.PG_DATABASE || 'mydb',

    entities: [Conversation, Summary],
    migrations: ['src/db/migrations/*.ts'],
    synchronize: false,
    logging: false,
});