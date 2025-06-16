import {Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn} from 'typeorm';

@Entity({name: 'users'})
@Unique(['telegramId'])
@Index(['telegramId'])
export class User {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({name: 'telegram_id', type: 'varchar', length: 70, unique: true, nullable: true})
    telegramId?: string;

    @Column({name: 'whats_app_id', type: 'varchar', length: 255, unique: true, nullable: true})
    whatsAppId?: string;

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

    @Column({name: 'telegram_topic_id', type: 'integer', nullable: true})
    telegramTopicId?: number;

    @Column({name: 'telegram_welcome_message_id', type: 'integer', nullable: true})
    telegramWelcomeMessageId?: number;

    @Column({name: 'telegram_chat_id', type: 'integer', nullable: true})
    telegramChatId?: number;

    @Column({name: 'telegram_topic_name', type: 'varchar', length: 255, nullable: true})
    telegramTopicName?: string;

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