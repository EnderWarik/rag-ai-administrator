import * as dotenv from "dotenv";
import {GraphController, IMessageAdapter} from "@/modules/lang-graph/GraphController";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {OpenAIService} from "@/modules/ai/OpenAIService";
import {appLogger} from "@/modules/logger/appLogger";
import {setupGlobalErrorHandling} from "@/modules/logger/composables/setupGlobalErrorHandling";
import {ConsoleAdapter} from "@/modules/adapters/ConsoleAdapter";

dotenv.config();

async function main() {
    appLogger.info("Приложение начало работу")

    setupGlobalErrorHandling()
    const messageService: IMessageAdapter = new ConsoleAdapter();

    const key = process.env.OPENAI_API_KEY;
    if (!key) {
        appLogger.error("OPENAI_API_KEY отсутствует в .env")
        process.exit(1);
    }
    const aiService: IAIService = new OpenAIService(key);

    const controller = new GraphController({aiService});

    controller.registerAdapter(messageService)
    await controller.startAll()
    appLogger.info("Приложение закончило инициализацию")
}


main().catch((error) => {
    appLogger.error("Глобальная ошибка", error)
    process.exit(1);
});