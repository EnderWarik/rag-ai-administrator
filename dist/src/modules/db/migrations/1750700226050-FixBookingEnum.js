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
exports.FixBookingEnum1750700226050 = void 0;
class FixBookingEnum1750700226050 {
    constructor() {
        this.name = 'FixBookingEnum1750700226050';
    }
    up(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`ALTER TYPE "public"."booking_contexts_stage_enum" RENAME TO "booking_contexts_stage_enum_old"`);
            yield queryRunner.query(`CREATE TYPE "public"."booking_contexts_stage_enum" AS ENUM('selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'ready_for_date', 'selecting_time', 'ready_for_booking')`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" DROP DEFAULT`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" TYPE "public"."booking_contexts_stage_enum" USING "stage"::"text"::"public"."booking_contexts_stage_enum"`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" SET DEFAULT 'selecting_branch'`);
            yield queryRunner.query(`DROP TYPE "public"."booking_contexts_stage_enum_old"`);
        });
    }
    down(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`CREATE TYPE "public"."booking_contexts_stage_enum_old" AS ENUM('selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'selecting_time', 'confirming')`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" DROP DEFAULT`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" TYPE "public"."booking_contexts_stage_enum_old" USING "stage"::"text"::"public"."booking_contexts_stage_enum_old"`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ALTER COLUMN "stage" SET DEFAULT 'selecting_branch'`);
            yield queryRunner.query(`DROP TYPE "public"."booking_contexts_stage_enum"`);
            yield queryRunner.query(`ALTER TYPE "public"."booking_contexts_stage_enum_old" RENAME TO "booking_contexts_stage_enum"`);
        });
    }
}
exports.FixBookingEnum1750700226050 = FixBookingEnum1750700226050;
