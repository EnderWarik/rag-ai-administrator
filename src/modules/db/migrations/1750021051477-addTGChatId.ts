import { MigrationInterface, QueryRunner } from "typeorm";

export class AddTGChatId1750021051477 implements MigrationInterface {
    name = 'AddTGChatId1750021051477'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_welcome_message"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_welcome_message_id" integer`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_chat_id" integer`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_chat_id"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_welcome_message_id"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_welcome_message" integer`);
    }

}
