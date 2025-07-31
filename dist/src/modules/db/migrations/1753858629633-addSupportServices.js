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
exports.AddSupportServices1753858629633 = void 0;
class AddSupportServices1753858629633 {
    constructor() {
        this.name = 'AddSupportServices1753858629633';
    }
    up(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`ALTER TABLE "booking_contexts" DROP COLUMN "service_id"`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ADD "service_id" integer array`);
        });
    }
    down(queryRunner) {
        return __awaiter(this, void 0, void 0, function* () {
            yield queryRunner.query(`ALTER TABLE "booking_contexts" DROP COLUMN "service_id"`);
            yield queryRunner.query(`ALTER TABLE "booking_contexts" ADD "service_id" integer`);
        });
    }
}
exports.AddSupportServices1753858629633 = AddSupportServices1753858629633;
