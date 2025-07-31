"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InitialSchema1753950874510 = void 0;
class InitialSchema1753950874510 {
    constructor() {
        this.name = 'InitialSchema1753950874510';
    }
    up(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`CREATE TABLE "conversations" ("id" SERIAL NOT NULL, "message_type" character varying(20) NOT NULL, "content" text NOT NULL, "timestamp" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "metadata" jsonb NOT NULL DEFAULT '{}', "user_id" character varying(255) NOT NULL, CONSTRAINT "PK_ee34f4f7ced4ec8681f26bf04ef" PRIMARY KEY ("id"))`);
            yield queryRunner.query(`CREATE INDEX "IDX_3a9ae579e61e81cc0e989afeb4" ON "conversations" ("user_id") `);
            yield queryRunner.query(`CREATE TABLE "summaries" ("id" SERIAL NOT NULL, "summary" text NOT NULL, "message_count" integer NOT NULL DEFAULT '0', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" character varying(255) NOT NULL, CONSTRAINT "UQ_fe2a093c22a9a030f16ddcc2f5d" UNIQUE ("user_id"), CONSTRAINT "PK_448e2a87db98ce2a6ee8946f392" PRIMARY KEY ("id"))`);
            yield queryRunner.query(`CREATE INDEX "IDX_fe2a093c22a9a030f16ddcc2f5" ON "summaries" ("user_id") `);
            yield queryRunner.query(`CREATE TABLE "users" ("id" SERIAL NOT NULL, "telegram_id" character varying(255), "platform" character varying(100) NOT NULL, "first_name" character varying(100), "last_name" character varying(100), "middle_name" character varying(100), "username" character varying(100), "telegram_username" character varying(100), "phone_number" character varying(20), "admin_telegram_topic_id" integer, "admin_telegram_welcome_message_id" integer, "chat_id" character varying(255), "is_operator_handle" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "metadata" jsonb NOT NULL DEFAULT '{}', CONSTRAINT "UQ_1a1e4649fd31ea6ec6b025c7bfc" UNIQUE ("telegram_id"), CONSTRAINT "UQ_f42ec8f1159e33141b84da1d922" UNIQUE ("chat_id"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
            yield queryRunner.query(`CREATE INDEX "IDX_f42ec8f1159e33141b84da1d92" ON "users" ("chat_id") `);
            yield queryRunner.query(`CREATE TYPE "public"."booking_contexts_stage_enum" AS ENUM('selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'selecting_date', 'selecting_time', 'ready_for_booking')`);
            yield queryRunner.query(`CREATE TABLE "booking_contexts" ("id" SERIAL NOT NULL, "user_id" character varying(255) NOT NULL, "branch_id" integer, "category_id" integer, "service_id" integer array, "staff_id" integer, "selected_date" date, "selected_time" TIME, "stage" "public"."booking_contexts_stage_enum" NOT NULL DEFAULT 'selecting_branch', "metadata" jsonb NOT NULL DEFAULT '{}', "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5d11b95d4794e634473ba7b5297" PRIMARY KEY ("id"))`);
            yield queryRunner.query(`CREATE UNIQUE INDEX "IDX_2f97025d0c78030ecd3d762ba1" ON "booking_contexts" ("user_id") `);
        });
    }
    down(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`DROP INDEX "public"."IDX_2f97025d0c78030ecd3d762ba1"`);
            yield queryRunner.query(`DROP TABLE "booking_contexts"`);
            yield queryRunner.query(`DROP TYPE "public"."booking_contexts_stage_enum"`);
            yield queryRunner.query(`DROP INDEX "public"."IDX_f42ec8f1159e33141b84da1d92"`);
            yield queryRunner.query(`DROP TABLE "users"`);
            yield queryRunner.query(`DROP INDEX "public"."IDX_fe2a093c22a9a030f16ddcc2f5"`);
            yield queryRunner.query(`DROP TABLE "summaries"`);
            yield queryRunner.query(`DROP INDEX "public"."IDX_3a9ae579e61e81cc0e989afeb4"`);
            yield queryRunner.query(`DROP TABLE "conversations"`);
        });
    }
}
exports.InitialSchema1753950874510 = InitialSchema1753950874510;
