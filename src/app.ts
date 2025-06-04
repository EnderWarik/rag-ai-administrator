import * as dotenv from "dotenv";
import {GraphController, IInputMessageAdapter} from "@/modules/lang-graph/GraphController";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {OpenAIService} from "@/modules/ai/OpenAIService";
import {appLogger} from "@/modules/logger/appLogger";
import {setupGlobalErrorHandling} from "@/modules/logger/composables/setupGlobalErrorHandling";
import {ConsoleAdapter} from "@/modules/adapters/ConsoleAdapter";
import {validateEnvKeys} from "@/utils/envValidator";

dotenv.config();

async function main() {
    appLogger.info("Приложение начало работу");

    setupGlobalErrorHandling();

    validateEnvKeys(["OPENAI_API_KEY", "AI_CONFIG_PATH"]);

    const messageService: IInputMessageAdapter = new ConsoleAdapter();
    const aiService: IAIService = new OpenAIService(process.env.OPENAI_API_KEY!);

    const controller = new GraphController({
        aiService,
        configPath: process.env.AI_CONFIG_PATH!
    });


    controller.registerFunctionHandlers({
        getCurrentTime: async (params: { timezone?: string }) => {
            const timezone = params.timezone || 'Europe/Moscow';
            const now = new Date();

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
        },

        getServiceInfo: async (params: { serviceName: string }) => {
            appLogger.info("Запрос информации об услуге", params);

            try {
                // Здесь должен быть реальный API вызов
                // const response = await fetch(`${API_URL}/services?name=${params.serviceName}`);
                // const data = await response.json();

                // Пока используем моковые данные
                const service = SERVICES_DB[params.serviceName];

                if (!service) {
                    // Пробуем найти частичное совпадение
                    const foundKey = Object.keys(SERVICES_DB).find(key =>
                        key.toLowerCase().includes(params.serviceName.toLowerCase())
                    );

                    if (foundKey) {
                        const foundService = SERVICES_DB[foundKey];
                        return {
                            success: true,
                            service: {
                                name: foundService.name,
                                price: `${foundService.price} рублей`,
                                duration: `${foundService.duration} минут`,
                                description: foundService.description
                            }
                        };
                    }

                    return {
                        success: false,
                        error: "Услуга не найдена",
                        availableServices: Object.keys(SERVICES_DB)
                    };
                }

                return {
                    success: true,
                    service: {
                        name: service.name,
                        price: `${service.price} рублей`,
                        duration: `${service.duration} минут`,
                        description: service.description
                    }
                };
            } catch (error) {
                appLogger.error("Ошибка получения информации об услуге", error as Error);
                return {
                    success: false,
                    error: "Не удалось получить информацию об услуге"
                };
            }
        },


        getBranchInfo: async (params: { branchName?: string }) => {
            appLogger.info("Запрос информации о филиале", params);

            try {
                if (!params.branchName) {
                    // Возвращаем список всех филиалов
                    return {
                        success: true,
                        branches: Object.values(BRANCHES_DB).map(branch => ({
                            name: branch.name,
                            address: branch.address,
                            metro: branch.metro,
                            workingHours: branch.workingHours,
                            phone: branch.phone
                        }))
                    };
                }

                const branch = BRANCHES_DB[params.branchName];

                if (!branch) {
                    return {
                        success: false,
                        error: "Филиал не найден",
                        availableBranches: Object.keys(BRANCHES_DB)
                    };
                }

                return {
                    success: true,
                    branch: {
                        name: branch.name,
                        address: branch.address,
                        metro: branch.metro,
                        workingHours: `Работаем ежедневно с ${branch.workingHours}`,
                        phone: branch.phone,
                        howToGet: "Подробную схему проезда можно посмотреть на нашем сайте"
                    }
                };
            } catch (error) {
                appLogger.error("Ошибка получения информации о филиале", error as Error);
                return {
                    success: false,
                    error: "Не удалось получить информацию о филиале"
                };
            }
        },


        cancelBooking: async (params: { phone: string; bookingId?: string }) => {
            appLogger.info("Запрос на отмену записи", params);

            try {
                // Здесь должен быть реальный API вызов
                // const response = await fetch(`${API_URL}/bookings/cancel`, {
                //     method: 'POST',
                //     body: JSON.stringify(params)
                // });

                // Моковый ответ
                if (!params.phone) {
                    return {
                        success: false,
                        error: "Необходимо указать номер телефона"
                    };
                }

                // Имитируем успешную отмену
                return {
                    success: true,
                    message: "Ваша запись успешно отменена",
                    details: {
                        refund: "Если вы вносили предоплату, она будет возвращена в течение 3-5 рабочих дней",
                        reschedule: "Вы можете записаться на другое время через наш сайт или по телефону"
                    }
                };
            } catch (error) {
                appLogger.error("Ошибка отмены записи", error as Error);
                return {
                    success: false,
                    error: "Не удалось отменить запись. Пожалуйста, позвоните нам для отмены"
                };
            }
        },


        connectOperator: async (params: { reason: string }) => {
            appLogger.info("Запрос на соединение с оператором", params);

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
        },

        // Кастомное условие для проверки негативного настроения
        condition_checkNegativeSentiment: (message: string, context: any) => {
            const negativeWords = [
                'плохо', 'ужасно', 'кошмар', 'недоволен', 'жалоба',
                'возмутительно', 'безобразие', 'отвратительно', 'разочарован'
            ];
            const lowerMessage = message.toLowerCase();
            return negativeWords.some(word => lowerMessage.includes(word));
        }
    });

    controller.registerInputAdapter(messageService);
    await controller.startAll();

    appLogger.info("Приложение успешно инициализировано");
}

main().catch((error) => {
    appLogger.error("Глобальная ошибка", error);
    process.exit(1);
});