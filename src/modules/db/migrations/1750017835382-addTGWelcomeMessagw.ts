import { MigrationInterface, QueryRunner } from "typeorm";

export class AddTGWelcomeMessagw1750017835382 implements MigrationInterface {
    name = 'AddTGWelcomeMessagw1750017835382'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "tg_username"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_username" character varying(100)`);
        await queryRunner.query(`ALTER TABLE "users" ADD "telegram_welcome_message" integer`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_welcome_message"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_username"`);
        await queryRunner.query(`ALTER TABLE "users" ADD "tg_username" character varying(100)`);
    }

}
