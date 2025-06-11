import { MigrationInterface, QueryRunner } from "typeorm";

export class AddIsOperatorHandleVariable1749652485183 implements MigrationInterface {
    name = 'AddIsOperatorHandleVariable1749652485183'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "users" ("id" SERIAL NOT NULL, "telegram_id" character varying(70), "whats_app_id" character varying(255), "platform" character varying(100) NOT NULL, "first_name" character varying(100), "last_name" character varying(100), "middle_name" character varying(100), "username" character varying(100), "phone_number" character varying(20), "telegram_topic_id" integer, "telegram_topic_name" character varying(255), "is_operator_handle" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "metadata" jsonb NOT NULL DEFAULT '{}', CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc" UNIQUE ("telegram_id"), CONSTRAINT "UQ_758aa0795982b64fc9ee589c775" UNIQUE ("whats_app_id"), CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc" UNIQUE ("telegram_id"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_1a1e4649fd31ea6ec6b025c7bf" ON "users" ("telegram_id") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_1a1e4649fd31ea6ec6b025c7bf"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
