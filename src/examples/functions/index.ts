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

export {getCurrentTime}