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
exports.AddBookingContext1750691723562 = void 0;
class AddBookingContext1750691723562 {
    constructor() {
        this.name = 'AddBookingContext1750691723562';
    }
    up(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`CREATE TYPE "public"."booking_contexts_stage_enum" AS ENUM('selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'selecting_time', 'confirming')`);
            yield queryRunner.query(`CREATE TABLE "booking_contexts" ("id" SERIAL NOT NULL, "user_id" character varying(255) NOT NULL, "branch_id" integer, "category_id" integer, "service_id" integer, "staff_id" integer, "selected_date" date, "selected_time" TIME, "stage" "public"."booking_contexts_stage_enum" NOT NULL DEFAULT 'selecting_branch', "metadata" jsonb NOT NULL DEFAULT '{}', "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5d11b95d4794e634473ba7b5297" PRIMARY KEY ("id"))`);
            yield queryRunner.query(`CREATE UNIQUE INDEX "IDX_2f97025d0c78030ecd3d762ba1" ON "booking_contexts" ("user_id") `);
        });
    }
    down(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`DROP INDEX "public"."IDX_2f97025d0c78030ecd3d762ba1"`);
            yield queryRunner.query(`DROP TABLE "booking_contexts"`);
            yield queryRunner.query(`DROP TYPE "public"."booking_contexts_stage_enum"`);
        });
    }
}
exports.AddBookingContext1750691723562 = AddBookingContext1750691723562;
