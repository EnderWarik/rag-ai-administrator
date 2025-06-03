import {IMessage} from "./IMessage";

export interface IMessageService {
    /**
     * Отправляет текстовое сообщение пользователю (по ID/номеру)
     * @param to — идентификатор получателя (номер телефона, chat ID и т.д.)
     * @param text — содержимое
     */
    sendText(to: string, text: string): Promise<void>;

    /**
     * Регистрирует слушатель входящих сообщений
     * @param handler — функция, получающая IMessage
     */
    onMessage(handler: (msg: IMessage) => Promise<void>): void;
}