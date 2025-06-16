import { MigrationInterface, QueryRunner } from "typeorm";

export class AddTGUserNameField1749810523420 implements MigrationInterface {
    name = 'AddTGUserNameField1749810523420'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "tg_username" character varying(100)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "tg_username"`);
    }

}
