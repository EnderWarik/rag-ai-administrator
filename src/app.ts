import * as dotenv from "dotenv";
import {GraphController, IMessageService} from "@/modules/langGraph/GraphController";
import {ConsoleMessageService} from "@/modules/message/ConsoleMessageService";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {OpenAIService} from "@/modules/ai/OpenAIService";
import {appLogger} from "@/modules/logger/appLogger";
import {setupGlobalErrorHandling} from "@/modules/logger/composables/setupGlobalErrorHandling";

dotenv.config();

async function main() {
    appLogger.info("Приложение начало работу")

    setupGlobalErrorHandling()

    const messageService: IMessageService = new ConsoleMessageService();

    const key = process.env.OPENAI_API_KEY;
    if (!key) {
        appLogger.error("OPENAI_API_KEY отсутствует в .env")
        process.exit(1);
    }
    const aiService: IAIService = new OpenAIService(key);

    new GraphController({ messageService, aiService });
    appLogger.info("Приложение закончило инициализацию")
}




main().catch((error) => {
    appLogger.error("Глобальная ошибка",error)
    process.exit(1);
});