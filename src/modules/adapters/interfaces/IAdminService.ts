import {User} from '@/modules/db/entities/User';
import {IMessage} from '@/modules/adapters/interfaces/IMessage';
import {IErrorLogData} from "@/modules/adapters/telegram/TelegramAdminService";

export interface IAdminService {
    /**
     * Запускает бота
     */
    start(): Promise<void>;

    /**
     * Останавливает бота
     */
    stop(): Promise<void>;

    /**
     * Генерирует QR-код из текста и отправляет его в админ-группу
     */
    sendQRCode(qrCodeText: string, platform: string): Promise<void>;

    /**
     * Формирует строку названия топика для пользователя
     */
    createTopicName(userId: number, platform: string): string;

    /**
     * Создаёт новый форум-топик для пользователя и возвращает его message_thread_id
     */
    createUserTopic(user: User): Promise<number>;

    /**
     * Проверяет, существует ли топик с переданным ID
     */
    checkTopicExists(topicId: number): Promise<boolean>;

    /**
     * Отправляет в админ-группу приветственное сообщение о новом пользователе
     */
    sendWelcomeMessage(user: User): Promise<void>;

    /**
     * Логирует в админ-топике сообщение пользователя
     */
    logUserMessage(user: User, message: IMessage): Promise<void>;

    /**
     * Логирует в админ-топике ответ AI
     */
    logAIResponse(user: User, response: string): Promise<void>;

    /**
     * Отправляет произвольное сообщение в заданный топик
     * @param topicId — идентификатор message_thread_id
     * @param messageText — HTML-содержимое сообщения
     * @param errorContext — текст для лога в случае ошибки
     */
    sendMessageToTopic(
        topicId: number,
        messageText: string,
        errorContext: string
    ): Promise<void>;

    /**
     * Логирует системную ошибку в админ-топике ошибок
     */
    logError(errorData: IErrorLogData): Promise<void>;
}