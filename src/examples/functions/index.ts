import {traceable} from "langsmith/traceable";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

const getCurrentTime = traceable(
    async (params: { timezone?: string }) => {
        const timezone = params.timezone || 'Europe/Moscow';
        const now = new Date();

        const appLogger = LoggerFactory.createWithAdminNotifier("app")
        try {
            const time = now.toLocaleTimeString('ru-RU', {
                timeZone: timezone,
                hour: '2-digit',
                minute: '2-digit'
            });
            const date = now.toLocaleDateString('ru-RU', {
                timeZone: timezone,
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });

            return {
                success: true,
                time,
                date,
                timezone
            };
        } catch (error) {
            appLogger.error("Ошибка получения времени", error as Error);
            return {
                success: false,
                error: "Не удалось получить время для указанного часового пояса"
            };
        }
    }
)
const connectOperator = traceable(
    async (params: { reason: string }) => {
        //todo: добаввить краткую характиристику диалога при коннекте с оператором
        const appLogger = LoggerFactory.createWithAdminNotifier("app")
        appLogger.debug("Запрос на соединение с оператором", params);

        try {
            // Здесь может быть интеграция с системой поддержки
            // Например, создание тикета или отправка уведомления менеджеру

            return {
                success: true,
                message: "Соединяю вас с оператором",
                details: {
                    waitTime: "Ожидаемое время ожидания: 2-3 минуты",
                    alternativeContact: "Вы также можете позвонить нам по телефону +7 (495) 123-45-67"
                }
            };
        } catch (error) {
            appLogger.error("Ошибка соединения с оператором", error as Error);
            return {
                success: false,
                error: "Не удалось связаться с оператором",
                alternativeContact: "Пожалуйста, позвоните нам по телефону +7 (495) 123-45-67"
            };
        }
    }
)

export {getCurrentTime, connectOperator}