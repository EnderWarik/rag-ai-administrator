import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBookingContext1750691723562 implements MigrationInterface {
    name = 'AddBookingContext1750691723562'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."booking_contexts_stage_enum" AS ENUM('selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'selecting_time', 'confirming')`);
        await queryRunner.query(`CREATE TABLE "booking_contexts" ("id" SERIAL NOT NULL, "user_id" character varying(255) NOT NULL, "branch_id" integer, "category_id" integer, "service_id" integer, "staff_id" integer, "selected_date" date, "selected_time" TIME, "stage" "public"."booking_contexts_stage_enum" NOT NULL DEFAULT 'selecting_branch', "metadata" jsonb NOT NULL DEFAULT '{}', "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5d11b95d4794e634473ba7b5297" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_2f97025d0c78030ecd3d762ba1" ON "booking_contexts" ("user_id") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_2f97025d0c78030ecd3d762ba1"`);
        await queryRunner.query(`DROP TABLE "booking_contexts"`);
        await queryRunner.query(`DROP TYPE "public"."booking_contexts_stage_enum"`);
    }

}
