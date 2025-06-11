import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUserSchema1749649783926 implements MigrationInterface {
    name = 'AddUserSchema1749649783926'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_53d8e45ffad2f1ecc76fd4696c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_0ab62dcce5d85423ca8ada79d2"`);
        await queryRunner.query(`ALTER TABLE "summaries" DROP CONSTRAINT "UQ_0ab62dcce5d85423ca8ada79d22"`);
        await queryRunner.query(`ALTER TABLE "conversations" DROP COLUMN "platform"`);
        await queryRunner.query(`ALTER TABLE "summaries" DROP COLUMN "platform"`);
        await queryRunner.query(`ALTER TABLE "summaries" ADD CONSTRAINT "UQ_fe2a093c22a9a030f16ddcc2f5d" UNIQUE ("user_id")`);
        await queryRunner.query(`CREATE INDEX "IDX_3a9ae579e61e81cc0e989afeb4" ON "conversations" ("user_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_fe2a093c22a9a030f16ddcc2f5" ON "summaries" ("user_id") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_fe2a093c22a9a030f16ddcc2f5"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_3a9ae579e61e81cc0e989afeb4"`);
        await queryRunner.query(`ALTER TABLE "summaries" DROP CONSTRAINT "UQ_fe2a093c22a9a030f16ddcc2f5d"`);
        await queryRunner.query(`ALTER TABLE "summaries" ADD "platform" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "conversations" ADD "platform" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "summaries" ADD CONSTRAINT "UQ_0ab62dcce5d85423ca8ada79d22" UNIQUE ("user_id", "platform")`);
        await queryRunner.query(`CREATE INDEX "IDX_0ab62dcce5d85423ca8ada79d2" ON "summaries" ("user_id", "platform") `);
        await queryRunner.query(`CREATE INDEX "IDX_53d8e45ffad2f1ecc76fd4696c" ON "conversations" ("user_id", "platform", "timestamp") `);
    }

}
