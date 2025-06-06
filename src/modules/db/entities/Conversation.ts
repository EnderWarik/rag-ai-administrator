import {Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn,} from 'typeorm';

@Entity({name: 'conversations'})
@Index(['userId', 'platform', 'timestamp'])
export class Conversation {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({name: 'user_id', type: 'varchar', length: 255})
    userId!: string;

    @Column({type: 'varchar', length: 100})
    platform!: string;

    @Column({name: 'message_type', type: 'varchar', length: 20})
    messageType!: 'human' | 'ai';

    @Column({type: 'text'})
    content!: string;

    @CreateDateColumn({type: 'timestamptz', name: 'timestamp'})
    timestamp!: Date;

    @Column({
        type: 'jsonb',
        default: {},
    })
    metadata!: Record<string, any>;
}