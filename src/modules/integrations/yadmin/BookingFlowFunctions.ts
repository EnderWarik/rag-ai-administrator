import {EnhancedState} from "@/modules/lang-graph/GraphController";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {UserService} from "@/modules/db/services/user/UserService";

export const connect_operator = async (context: EnhancedState, params: {
    reason: string;
    urgency?: 'low' | 'medium' | 'high';
    client_phone?: string;
}) =>
{
    const logger = LoggerFactory.create("connect_operator");

    try {
        const urgencyTexts = {
            low: 'Обычный запрос',
            medium: 'Средней важности',
            high: 'Срочный вопрос'
        };

        const urgencyLevel = params.urgency || 'medium';

        logger.info("Запрос на соединение с оператором", {
            reason: params.reason,
            urgency: urgencyLevel,
            client_phone: params.client_phone
        });

        // В реальной системе здесь должна быть логика создания тикета
        // и уведомления управляющей

        let message = `🔔 Ваш запрос передан управляющей!\n\n`;
        message += `📋 **Причина обращения:** ${params.reason}\n`;
        message += `⚡ **Приоритет:** ${urgencyTexts[urgencyLevel]}\n`;

        if (params.client_phone) {
            message += `📞 **Контактный телефон:** ${params.client_phone}\n`;
        }

        message += `\n⏱️ **Время ожидания:** до 15 минут\n`;
        message += `💬 Управляющая свяжется с Вами в этом чате или по телефону.\n\n`;

        if (urgencyLevel === 'high') {
            message += `🚨 Из-за высокого приоритета Ваш запрос будет обработан в первую очередь.`;
        } else {
            message += `📝 А пока Вы ждете, можете продолжить пользоваться ботом для записи или просмотра услуг.`;
        }

        return {
            success: true,
            message,
            operator_request: {
                reason: params.reason,
                urgency: urgencyLevel,
                client_phone: params.client_phone,
                timestamp: new Date().toISOString(),
                status: 'pending'
            }
        };

    } catch (error) {
        logger.error("Ошибка соединения с оператором", error as Error);
        return {
            success: false,
            error: "Не удалось передать запрос управляющей. Попробуйте позвонить напрямую: +7 (999) 123-45-67"
        };
    }
};

export const save_name = async (state: EnhancedState, params: { name: string }) => {
    console.log("Имя пользователя", params.name);

    const userService = new UserService();

    try {
        const existingUser = await userService.findUser({
            id: parseFloat(state.userId),
            platform: state.platform
        });

        if (existingUser) {
            const updatedUser = await userService.updateUser(existingUser.id, {
                firstName: params.name
            });

            return;
        } else {
            throw new Error(`Пользователя с ${state.userId} на ${state.platform} не существует`)
        }
    } catch (error) {
        console.error("Ошибка при сохранении имени пользователя:", error);
        throw error;
    }
};

export const save_phone = async (state: EnhancedState, params: { phone: string }) => {
    console.log("Номер пользователя", params.phone);

    const userService = new UserService();

    try {
        const existingUser = await userService.findUser({
            id: parseFloat(state.userId),
            platform: state.platform
        });

        if (existingUser) {
            const updatedUser = await userService.updateUser(existingUser.id, {
                phoneNumber: params.phone
            });

            return;
        } else {
            throw new Error(`Пользователя с ${state.userId} на ${state.platform} не существует`)
        }
    } catch (error) {
        console.error("Ошибка при сохранении номера телефона пользователя:", error);
        throw error;
    }
};
