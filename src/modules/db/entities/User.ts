import {Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn} from 'typeorm';

@Entity({name: 'users'})
@Unique(['chatId'])
@Index(['chatId'])
export class User {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({name: 'telegram_id', type: 'varchar', length: 255, unique: true, nullable: true})
    platformId?: string;

    @Column({type: 'varchar', length: 100})
    platform!: string;

    @Column({name: 'first_name', type: 'varchar', length: 100, nullable: true})
    firstName?: string;

    @Column({name: 'last_name', type: 'varchar', length: 100, nullable: true})
    lastName?: string;

    @Column({name: 'middle_name', type: 'varchar', length: 100, nullable: true})
    middleName?: string;

    @Column({name: 'username', type: 'varchar', length: 100, nullable: true})
    username?: string;

    @Column({name: 'telegram_username', type: 'varchar', length: 100, nullable: true})
    telegramUsername?: string;

    @Column({name: 'phone_number', type: 'varchar', length: 20, nullable: true})
    phoneNumber?: string;

    @Column({name: 'admin_telegram_topic_id', type: 'integer', nullable: true})
    adminTelegramTopicId?: number;

    @Column({name: 'admin_telegram_welcome_message_id', type: 'integer', nullable: true})
    adminTelegramWelcomeMessageId?: number;

    @Column({name: 'chat_id', type: 'varchar', length: 255, nullable: true})
    chatId: string;

    @Column({name: 'is_operator_handle', type: 'boolean', default: false})
    isOperatorHandle?: boolean;

    @CreateDateColumn({type: 'timestamptz', name: 'created_at'})
    createdAt!: Date;

    @UpdateDateColumn({type: 'timestamptz', name: 'updated_at'})
    updatedAt!: Date;

    @Column({
        type: 'jsonb',
        name: 'metadata',
        default: {},
    })
    metadata!: Record<string, any>;

}