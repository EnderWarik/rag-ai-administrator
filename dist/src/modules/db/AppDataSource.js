"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
exports.AppDataSource = void 0;
exports.initDataSource = initDataSource;
const typeorm_1 = require("typeorm");
const Conversation_1 = require("../../modules/db/entities/Conversation");
const Summary_1 = require("../../modules/db/entities/Summary");
const dotenv = __importStar(require("dotenv"));
const User_1 = require("../../modules/db/entities/User");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
const BookingContext_1 = require("../../modules/db/entities/BookingContext");
dotenv.config();
const isDevelopment = process.env.NODE_ENV === 'development';
exports.AppDataSource = new typeorm_1.DataSource({
    type: 'postgres',
    host: process.env.PG_HOST,
    port: +(process.env.PG_PORT),
    username: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
    database: process.env.PG_DB,
    entities: isDevelopment
        ? [Conversation_1.Conversation, Summary_1.Summary, User_1.User, BookingContext_1.BookingContext]
        : ['dist/src/modules/db/entities/*.js'], // для продакшена указываем скомпилированные файлы
    //'src/modules/db/migrations/*.ts'
    migrations: isDevelopment
        ? []
        : ['dist/src/modules/db/migrations/*.js'], // для продакшена тоже .js файлы
    synchronize: false,
    logging: false,
});
function initDataSource() {
    return __awaiter(this, void 0, void 0, function* () {
        const logger = LoggerFactory_1.LoggerFactory.create("AppDataSource");
        try {
            yield exports.AppDataSource.initialize();
            logger.info("Подключение к бд успешно");
        }
        catch (error) {
            logger.error("Ошибка подключения к бд", error);
            throw error;
        }
    });
}
