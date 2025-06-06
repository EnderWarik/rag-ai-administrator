import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1749224726213 implements MigrationInterface {
    name = 'InitialSchema1749224726213'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "conversations" ("id" SERIAL NOT NULL, "user_id" character varying(255) NOT NULL, "platform" character varying(100) NOT NULL, "message_type" character varying(20) NOT NULL, "content" text NOT NULL, "timestamp" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "metadata" jsonb NOT NULL DEFAULT '{}', CONSTRAINT "PK_ee34f4f7ced4ec8681f26bf04ef" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_53d8e45ffad2f1ecc76fd4696c" ON "conversations" ("user_id", "platform", "timestamp") `);
        await queryRunner.query(`CREATE TABLE "summaries" ("id" SERIAL NOT NULL, "user_id" character varying(255) NOT NULL, "platform" character varying(100) NOT NULL, "summary" text NOT NULL, "message_count" integer NOT NULL DEFAULT '0', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_0ab62dcce5d85423ca8ada79d22" UNIQUE ("user_id", "platform"), CONSTRAINT "PK_448e2a87db98ce2a6ee8946f392" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_0ab62dcce5d85423ca8ada79d2" ON "summaries" ("user_id", "platform") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_0ab62dcce5d85423ca8ada79d2"`);
        await queryRunner.query(`DROP TABLE "summaries"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_53d8e45ffad2f1ecc76fd4696c"`);
        await queryRunner.query(`DROP TABLE "conversations"`);
    }

}
