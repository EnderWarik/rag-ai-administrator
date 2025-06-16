import {FindManyOptions, FindOptionsWhere, Repository} from 'typeorm';
import {User} from "@/modules/db/entities/User";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {AppDataSource} from "@/modules/db/AppDataSource";

export interface CreateUserDto {
    platform: string;
    telegramId?: string;
    whatsAppId?: string;
    firstName?: string;
    lastName?: string;
    middleName?: string;
    telegramWelcomeMessageId?: number;
    telegramChatId?: number;
    telegramUsername?: string;
    username?: string;
    phoneNumber?: string;
    telegramTopicId?: number;
    telegramTopicName?: string;
    isOperatorHandle?: boolean;
    metadata?: Record<string, any>;
}

export interface UpdateUserDto {
    firstName?: string;
    lastName?: string;
    middleName?: string;
    telegramWelcomeMessageId?: number;
    telegramChatId?: number;
    username?: string;
    phoneNumber?: string;
    telegramUsername?: string;
    telegramTopicId?: number;
    telegramTopicName?: string;
    isOperatorHandle?: boolean;
    metadata?: Record<string, any>;
}

export interface UserFilters {
    platform?: string;
    telegramId?: string;
    whatsAppId?: string;
    username?: string;
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
    isOperatorHandle?: boolean;
}

export interface PaginationOptions {
    page?: number;
    limit?: number;
    sortBy?: keyof User;
    sortOrder?: 'ASC' | 'DESC';
}

export class UserService {

    private userRepository: Repository<User>

    constructor() {
        this.userRepository = AppDataSource.getRepository(User);
    }

    async createUser(userData: CreateUserDto): Promise<User> {
        const user = this.userRepository.create(userData);
        return await this.userRepository.save(user);
    }

    async findUser(
        userData: Partial<CreateUserDto> & { id?: number }
    ): Promise<User | null> {
        const identifierFields = [
            userData.id && {id: userData.id},
            userData.telegramId && {telegramId: userData.telegramId},
            userData.telegramChatId && {telegramChatId: userData.telegramChatId},
            userData.telegramTopicId && {telegramTopicId: userData.telegramTopicId},
            userData.whatsAppId && {whatsAppId: userData.whatsAppId},
            userData.phoneNumber && {phoneNumber: userData.phoneNumber}
        ].filter(Boolean);

        for (const identifier of identifierFields) {
            if (identifier) {
                const user = await this.userRepository.findOne({
                    where: {
                        ...identifier,
                        platform: userData.platform
                    }
                });

                if (user) {
                    return user;
                }
            }
        }

        return null
    }

    async getUserByAnyId(
        id: string | number,
        idType?: 'id' | 'telegramId' | 'whatsAppId' | 'phoneNumber'
    ): Promise<User | null> {
        if (idType) {
            return await this.userRepository.findOne({
                where: {[idType]: id}
            });
        }

        return this.getUserById(id as number);
    }

    async getUserById(id: number): Promise<User | null> {
        return await this.userRepository.findOne({
            where: {id}
        });
    }

    async getUserByPhoneNumber(phoneNumber: string): Promise<User | null> {
        return await this.userRepository.findOne({
            where: {phoneNumber}
        });
    }

    async getUsers(
        filters: UserFilters = {},
        pagination: PaginationOptions = {}
    ): Promise<{ users: User[]; total: number; page: number; totalPages: number }> {
        const {
            page = 1,
            limit = 10,
            sortBy = 'createdAt',
            sortOrder = 'DESC'
        } = pagination;

        const where: FindOptionsWhere<User> = {};

        if (filters.platform) where.platform = filters.platform;
        if (filters.telegramId) where.telegramId = filters.telegramId;
        if (filters.whatsAppId) where.whatsAppId = filters.whatsAppId;
        if (filters.username) where.username = filters.username;
        if (filters.firstName) where.firstName = filters.firstName;
        if (filters.lastName) where.lastName = filters.lastName;
        if (filters.phoneNumber) where.phoneNumber = filters.phoneNumber;
        if (filters.isOperatorHandle !== undefined) where.isOperatorHandle = filters.isOperatorHandle;

        const options: FindManyOptions<User> = {
            where,
            order: {[sortBy]: sortOrder},
            skip: (page - 1) * limit,
            take: limit
        };

        const [users, total] = await this.userRepository.findAndCount(options);

        return {
            users,
            total,
            page,
            totalPages: Math.ceil(total / limit)
        };
    }

    async getOperatorHandledUsers(): Promise<User[]> {
        return await this.userRepository.find({
            where: {isOperatorHandle: true},
            order: {updatedAt: 'DESC'}
        });
    }

    async updateUser(id: number, updateData: UpdateUserDto): Promise<User> {
        const user = await this.getUserById(id);
        if (!user) {
            throw new Error(`User with id ${id} not found`);
        }

        Object.assign(user, updateData);
        return await this.userRepository.save(user);
    }

    async toggleOperatorHandle(id: number): Promise<User | null> {
        const user = await this.getUserById(id);
        if (!user) {
            return null;
        }

        user.isOperatorHandle = !user.isOperatorHandle;
        return await this.userRepository.save(user);
    }

    async setOperatorHandle(id: number, isOperatorHandle: boolean): Promise<User | null> {
        return await this.updateUser(id, {isOperatorHandle});
    }

    async updateUserMetadata(id: number, metadata: Record<string, any>): Promise<User | null> {
        const user = await this.getUserById(id);
        if (!user) {
            return null;
        }

        user.metadata = {...user.metadata, ...metadata};
        return await this.userRepository.save(user);
    }

    async userExists(id: number): Promise<boolean> {
        const count = await this.userRepository.count({where: {id}});
        return count > 0;
    }

    async getUsersStats(): Promise<{
        total: number;
        operatorHandled: number;
        byPlatform: Record<string, number>;
        withTelegramTopics: number;
        withWhatsApp: number;
    }> {
        const total = await this.userRepository.count();
        const operatorHandled = await this.userRepository.count({where: {isOperatorHandle: true}});
        const withTelegramTopics = await this.userRepository.count({
            where: {telegramTopicId: {$ne: null} as any}
        });
        const withWhatsApp = await this.userRepository.count({
            where: {whatsAppId: {$ne: null} as any}
        });

        // Статистика по платформам
        const platformStats = await this.userRepository
            .createQueryBuilder('user')
            .select('user.platform', 'platform')
            .addSelect('COUNT(*)', 'count')
            .groupBy('user.platform')
            .getRawMany();

        const byPlatform: Record<string, number> = {};
        platformStats.forEach(stat => {
            byPlatform[stat.platform] = parseInt(stat.count);
        });

        return {
            total,
            operatorHandled,
            byPlatform,
            withTelegramTopics,
            withWhatsApp
        };
    }

    createUserDtoFromMessage(message: IMessage): CreateUserDto {
        const baseDto: CreateUserDto = {
            platform: message.platform,
            metadata: message.metadata || {}
        };

        switch (message.platform.toLowerCase()) {
            case 'telegram':
                return {
                    ...baseDto,
                    telegramId: message.userId,
                    telegramUsername: message.metadata?.userName,
                    telegramChatId: parseFloat(message.chatId)
                };

            case 'whatsapp':
                return {
                    ...baseDto,
                    whatsAppId: message.userId,
                    phoneNumber: message.userId
                };

            default:
                return baseDto;
        }
    }

    async deleteUser(id: number): Promise<boolean> {
        const result = await this.userRepository.delete(id);
        return result.affected != undefined && result.affected > 0;
    }
}