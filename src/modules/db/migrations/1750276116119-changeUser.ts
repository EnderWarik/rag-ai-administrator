import { MigrationInterface, QueryRunner } from "typeorm";

export class ChangeUser1750276116119 implements MigrationInterface {
    name = 'ChangeUser1750276116119'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_1a1e4649fd31ea6ec6b025c7bf"`);
        await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "UQ_758aa0795982b64fc9ee589c775"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "whats_app_id"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_topic_id"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_topic_name"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_welcome_message_id"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_chat_id"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "admin_telegram_topic_id" integer`);
        await queryRunner.query(`ALTER TABLE "users" ADD "admin_telegram_welcome_message_id" integer`);
        await queryRunner.query(`ALTER TABLE "users" ADD "chat_id" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "UQ_f42ec8f1159e33141b84da1d922" UNIQUE ("chat_id")`);
        await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_id"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_id" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc" UNIQUE ("telegram_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_f42ec8f1159e33141b84da1d92" ON "users" ("chat_id") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_f42ec8f1159e33141b84da1d92"`);
        await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_id"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_id" character varying(70)`);
        await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc" UNIQUE ("telegram_id")`);
        await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "UQ_f42ec8f1159e33141b84da1d922"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "chat_id"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "admin_telegram_welcome_message_id"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "admin_telegram_topic_id"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_chat_id" integer`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_welcome_message_id" integer`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_topic_name" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_topic_id" integer`);
        await queryRunner.query(`ALTER TABLE "users" ADD "whats_app_id" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "UQ_758aa0795982b64fc9ee589c775" UNIQUE ("whats_app_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_1a1e4649fd31ea6ec6b025c7bf" ON "users" ("telegram_id") `);
    }

}
