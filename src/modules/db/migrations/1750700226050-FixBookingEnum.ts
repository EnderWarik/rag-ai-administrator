import { MigrationInterface, QueryRunner } from "typeorm";

export class FixBookingEnum1750700226050 implements MigrationInterface {
    name = 'FixBookingEnum1750700226050'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."booking_contexts_stage_enum" RENAME TO "booking_contexts_stage_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."booking_contexts_stage_enum" AS ENUM('selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'ready_for_date', 'selecting_time', 'ready_for_booking')`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" TYPE "public"."booking_contexts_stage_enum" USING "stage"::"text"::"public"."booking_contexts_stage_enum"`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" SET DEFAULT 'selecting_branch'`);
        await queryRunner.query(`DROP TYPE "public"."booking_contexts_stage_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."booking_contexts_stage_enum_old" AS ENUM('selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'selecting_time', 'confirming')`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" TYPE "public"."booking_contexts_stage_enum_old" USING "stage"::"text"::"public"."booking_contexts_stage_enum_old"`);
        await queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" SET DEFAULT 'selecting_branch'`);
        await queryRunner.query(`DROP TYPE "public"."booking_contexts_stage_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."booking_contexts_stage_enum_old" RENAME TO "booking_contexts_stage_enum"`);
    }

}
