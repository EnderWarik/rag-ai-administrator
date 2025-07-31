import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSupportServices1753858629633 implements MigrationInterface {
    name = 'AddSupportServices1753858629633'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "booking_contexts" DROP COLUMN "service_id"`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ADD "service_id" integer array`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "booking_contexts" DROP COLUMN "service_id"`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ADD "service_id" integer`);
    }

}
