import {Column, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn,} from 'typeorm';

@Entity({name: 'summaries'})
@Unique(['userId', 'platform'])
@Index(['userId', 'platform'])
export class Summary {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({name: 'user_id', type: 'varchar', length: 255})
    userId!: string;

    @Column({type: 'varchar', length: 100})
    platform!: string;

    @Column({type: 'text'})
    summary!: string;

    @Column({name: 'message_count', type: 'integer', default: 0})
    messageCount!: number;

    @UpdateDateColumn({type: 'timestamptz', name: 'updated_at'})
    updatedAt!: Date;
}