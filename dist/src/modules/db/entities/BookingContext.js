"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BookingContext = void 0;
const typeorm_1 = require("typeorm");
let BookingContext = class BookingContext {
};
exports.BookingContext = BookingContext;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], BookingContext.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_id', type: 'varchar', length: 255 }),
    __metadata("design:type", String)
], BookingContext.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'branch_id', nullable: true }),
    __metadata("design:type", Number)
], BookingContext.prototype, "branchId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'category_id', nullable: true }),
    __metadata("design:type", Number)
], BookingContext.prototype, "categoryId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'service_id', type: 'int', array: true, nullable: true }),
    __metadata("design:type", Array)
], BookingContext.prototype, "serviceId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'staff_id', nullable: true }),
    __metadata("design:type", Number)
], BookingContext.prototype, "staffId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'selected_date', type: 'date', nullable: true }),
    __metadata("design:type", Date)
], BookingContext.prototype, "selectedDate", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'selected_time', type: 'time', nullable: true }),
    __metadata("design:type", String)
], BookingContext.prototype, "selectedTime", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: ['selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'selecting_date', 'selecting_time', 'ready_for_booking'], default: 'selecting_branch' }),
    __metadata("design:type", String)
], BookingContext.prototype, "stage", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', default: {} }),
    __metadata("design:type", Object)
], BookingContext.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    __metadata("design:type", Date)
], BookingContext.prototype, "updatedAt", void 0);
exports.BookingContext = BookingContext = __decorate([
    (0, typeorm_1.Entity)({ name: 'booking_contexts' }),
    (0, typeorm_1.Index)(['userId'], { unique: true })
], BookingContext);
