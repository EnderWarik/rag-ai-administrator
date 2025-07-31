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
exports.UserService = void 0;
const User_1 = require("../../../../modules/db/entities/User");
const AppDataSource_1 = require("../../../../modules/db/AppDataSource");
class UserService {
    constructor() {
        this.userRepository = AppDataSource_1.AppDataSource.getRepository(User_1.User);
    }
    createUser(userData) {
        return __awaiter(this, void 0, void 0, function* () {
            const user = this.userRepository.create(userData);
            return yield this.userRepository.save(user);
        });
    }
    findUser(userData) {
        return __awaiter(this, void 0, void 0, function* () {
            const identifierFields = [
                userData.id && { id: userData.id },
                userData.chatId && { chatId: userData.chatId },
                userData.adminTelegramTopicId && { adminTelegramTopicId: userData.adminTelegramTopicId },
                userData.phoneNumber && { phoneNumber: userData.phoneNumber }
            ].filter(Boolean);
            for (const identifier of identifierFields) {
                if (identifier) {
                    const user = yield this.userRepository.findOne({
                        where: Object.assign(Object.assign({}, identifier), { platform: userData.platform })
                    });
                    if (user) {
                        return user;
                    }
                }
            }
            return null;
        });
    }
    getUserById(id) {
        return __awaiter(this, void 0, void 0, function* () {
            return yield this.userRepository.findOne({
                where: { id }
            });
        });
    }
    getUserByPhoneNumber(phoneNumber) {
        return __awaiter(this, void 0, void 0, function* () {
            return yield this.userRepository.findOne({
                where: { phoneNumber }
            });
        });
    }
    getUsers() {
        return __awaiter(this, arguments, void 0, function* (filters = {}, pagination = {}) {
            const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'DESC' } = pagination;
            const where = {};
            if (filters.platform)
                where.platform = filters.platform;
            if (filters.chatId)
                where.chatId = filters.chatId;
            if (filters.username)
                where.username = filters.username;
            if (filters.firstName)
                where.firstName = filters.firstName;
            if (filters.lastName)
                where.lastName = filters.lastName;
            if (filters.phoneNumber)
                where.phoneNumber = filters.phoneNumber;
            if (filters.isOperatorHandle !== undefined)
                where.isOperatorHandle = filters.isOperatorHandle;
            const options = {
                where,
                order: { [sortBy]: sortOrder },
                skip: (page - 1) * limit,
                take: limit
            };
            const [users, total] = yield this.userRepository.findAndCount(options);
            return {
                users,
                total,
                page,
                totalPages: Math.ceil(total / limit)
            };
        });
    }
    getOperatorHandledUsers() {
        return __awaiter(this, void 0, void 0, function* () {
            return yield this.userRepository.find({
                where: { isOperatorHandle: true },
                order: { updatedAt: 'DESC' }
            });
        });
    }
    updateUser(id, updateData) {
        return __awaiter(this, void 0, void 0, function* () {
            const user = yield this.getUserById(id);
            if (!user) {
                throw new Error(`User with id ${id} not found`);
            }
            Object.assign(user, updateData);
            return yield this.userRepository.save(user);
        });
    }
    toggleOperatorHandle(id) {
        return __awaiter(this, void 0, void 0, function* () {
            const user = yield this.getUserById(id);
            if (!user) {
                return null;
            }
            user.isOperatorHandle = !user.isOperatorHandle;
            return yield this.userRepository.save(user);
        });
    }
    setOperatorHandle(id, isOperatorHandle) {
        return __awaiter(this, void 0, void 0, function* () {
            return yield this.updateUser(id, { isOperatorHandle });
        });
    }
    updateUserMetadata(id, metadata) {
        return __awaiter(this, void 0, void 0, function* () {
            const user = yield this.getUserById(id);
            if (!user) {
                return null;
            }
            user.metadata = Object.assign(Object.assign({}, user.metadata), metadata);
            return yield this.userRepository.save(user);
        });
    }
    userExists(id) {
        return __awaiter(this, void 0, void 0, function* () {
            const count = yield this.userRepository.count({ where: { id } });
            return count > 0;
        });
    }
    createUserDtoFromMessage(message) {
        var _a;
        const baseDto = {
            platform: message.platform,
            metadata: message.metadata || {}
        };
        switch (message.platform.toLowerCase()) {
            case 'telegram':
                return Object.assign(Object.assign({}, baseDto), { chatId: message.chatId, telegramUsername: (_a = message.metadata) === null || _a === void 0 ? void 0 : _a.userName });
            case 'whatsapp':
                return Object.assign(Object.assign({}, baseDto), { chatId: message.userId, phoneNumber: message.userId });
            default:
                return baseDto;
        }
    }
    deleteUser(id) {
        return __awaiter(this, void 0, void 0, function* () {
            const result = yield this.userRepository.delete(id);
            return result.affected != undefined && result.affected > 0;
        });
    }
}
exports.UserService = UserService;
