import * as dotenv from "dotenv";
import {GraphController, IMessageService} from "@/modules/langGraph/GraphController";
import {ConsoleMessageService} from "@/modules/message/ConsoleMessageService";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {OpenAIService} from "@/modules/ai/OpenAIService";
import {createLogger} from "@/modules/logger/Logger";
dotenv.config();

async function main() {
    const messageService: IMessageService = new ConsoleMessageService();
    console.log("ConsoleMessageService запущен. Введите сообщения ниже.");


    const key = process.env.OPENAI_API_KEY;
    if (!key) {
        console.error("ERROR: AI_SERVICE_TYPE=openai, но OPENAI_API_KEY не найден в .env");
        process.exit(1);
    }
    const aiService: IAIService = new OpenAIService(key);
    console.log("Используем OpenAIService (ChatGPT).");

    new GraphController({ messageService, aiService });
}




main().catch((e) => {
    console.error("Fatal error:", e);
    process.exit(1);
});