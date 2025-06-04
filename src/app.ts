import * as dotenv from "dotenv";
import {GraphController, IMessageAdapter} from "@/modules/lang-graph/GraphController";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {OpenAIService} from "@/modules/ai/OpenAIService";
import {appLogger} from "@/modules/logger/appLogger";
import {setupGlobalErrorHandling} from "@/modules/logger/composables/setupGlobalErrorHandling";
import {ConsoleAdapter} from "@/modules/adapters/ConsoleAdapter";
import {AIConfigManager} from "@/modules/config/AIConfigManager";

dotenv.config();

async function main() {
    appLogger.info("Приложение начало работу")

    setupGlobalErrorHandling()
    const messageService: IMessageAdapter = new ConsoleAdapter();
    //todo: сделать проверку env
    const aiService: IAIService = new OpenAIService(process.env.OPENAI_API_KEY!);

    const controller = new GraphController(
        {
            aiService,
            configPath: process.env.AI_CONFIG_PATH
        });

    //todo: сделать проверку env
    const configManager = new AIConfigManager(process.env.AI_CONFIG_PATH);
    configManager.registerFunctionHandler('myCustomFunction', async (params) => {
        console.log('Вызвана кастомная функция', params);
        return {success: true, data: 'Custom result'};
    });

    controller.registerAdapter(messageService)
    await controller.startAll()
    appLogger.info("Приложение закончило инициализацию")
}


main().catch((error) => {
    appLogger.error("Глобальная ошибка", error)
    process.exit(1);
});