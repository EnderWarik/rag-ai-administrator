import {Column, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn} from 'typeorm';

@Entity({name: 'booking_contexts'})
@Index(['userId'], {unique: true})
export class BookingContext {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({name: 'user_id', type: 'varchar', length: 255})
    userId!: string;

    @Column({name: 'branch_id', nullable: true})
    branchId?: number;

    @Column({name: 'category_id', nullable: true})
    categoryId?: number;

    @Column({name: 'service_id', type: 'int', array: true, nullable: true})
    serviceId?: number[];

    @Column({name: 'staff_id', nullable: true})
    staffId?: number;

    @Column({name: 'selected_date', type: 'date', nullable: true})
    selectedDate?: Date;

    @Column({name: 'selected_time', type: 'time', nullable: true})
    selectedTime?: string;

    @Column({type: 'enum', enum: ['selecting_branch', 'selecting_category', 'selecting_service', 'selecting_staff', 'selecting_date', 'selecting_time', 'ready_for_booking'], default: 'selecting_branch'})
    stage!: string;

    @Column({type: 'jsonb', default: {}})
    metadata!: Record<string, any>;

    @UpdateDateColumn({type: 'timestamptz'})
    updatedAt!: Date;
}