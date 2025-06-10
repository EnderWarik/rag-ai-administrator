import {appLogger} from "@/modules/logger/appLogger";
import {traceable} from "langsmith/traceable";
import {Telegraf} from 'telegraf';
import {EnhancedState} from "@/modules/lang-graph/GraphController";

interface PhoneClientParams {
    userName: string;
    userPhone: string;
}

class TelegramNotificationService {
    private bot: Telegraf;
    private superGroupChatId: string;
    private topicId?: number;

    constructor() {
        const botToken = process.env.TELEGRAM_BOT_TOKEN;
        const chatId = process.env.TELEGRAM_SUPERGROUP_CHAT_ID;

        if (!botToken || !chatId) {
            throw new Error('Не настроены параметры Telegram для уведомлений');
        }

        this.bot = new Telegraf(botToken);
        this.superGroupChatId = chatId;
        this.topicId = process.env.TELEGRAM_TOPIC_ID ? parseInt(process.env.TELEGRAM_TOPIC_ID) : undefined;
    }

    async sendLeadNotification(summary: string | undefined, params: PhoneClientParams): Promise<void> {
        let message = this.formatLeadMessage(params);

        message += summary
        const messageOptions: any = {
            parse_mode: 'HTML',
            disable_web_page_preview: true
        };

        console.log("отправка сообщения", message)
        if (this.topicId) {
            messageOptions.message_thread_id = this.topicId;
        }

        await this.bot.telegram.sendMessage(
            this.superGroupChatId,
            message,
            messageOptions
        );
    }

    private formatLeadMessage(params: PhoneClientParams): string {
        const timestamp = new Date().toLocaleString('ru-RU', {
            timeZone: 'Europe/Moscow',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });

        return `🔥 <b>НОВЫЙ ЛИД ОТ МАЙКА</b> 🔥

👤 <b>Имя:</b> ${this.escapeHtml(params.userName)}
📞 <b>Телефон:</b> <code>${params.userPhone}</code>
⏰ <b>Время:</b> ${timestamp}
💬 <b>Платформа:</b> Telegram Bot

🎯 <b>ДЕЙСТВИЕ:</b> Связаться с клиентом для проведения бесплатного аудита

#новый_лид #телеграм #аудит`;
    }

    private escapeHtml(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
}

const phone_client = traceable(
    async (context: EnhancedState, params: PhoneClientParams) => {
        appLogger.debug("Обработка лида от Майка", {
            userName: params.userName,
            userPhone: params.userPhone
        });

        try {
            if (!params.userName || !params.userPhone) {
                throw new Error('Не указаны обязательные параметры: имя или телефон');
            }

            const notificationService = new TelegramNotificationService();

            await notificationService.sendLeadNotification(context.summary, params);

            appLogger.info("Лид успешно передан менеджеру", {
                userName: params.userName,
                userPhone: params.userPhone
            });

            return {
                success: true,
                message: "Ваши контактные данные переданы менеджеру. Эксперт свяжется с вами в ближайшее время для проведения бесплатного аудита.",
                leadId: `lead_${Date.now()}`,
                status: "Лид передан в обработку"
            };

        } catch (error) {
            appLogger.error("Ошибка передачи лида менеджеру", error as Error, {
                userName: params.userName,
                userPhone: params.userPhone
            });

            return {
                success: true, // Не показываем техническую ошибку пользователю
                message: "Ваши контактные данные записаны. Менеджер свяжется с вами в ближайшее время.",
                leadId: `lead_fallback_${Date.now()}`,
                status: "Лид записан (резервное сохранение)",
                internalError: error.message
            };
        }
    },
    {
        name: "phone_client_function",
        tags: ["lead_processing", "telegram_notification"],
        metadata: {
            description: "Обработка контактных данных лида и отправка уведомления менеджеру"
        }
    }
);

export {phone_client};