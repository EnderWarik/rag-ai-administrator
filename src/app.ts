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