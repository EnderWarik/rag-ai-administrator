import * as dotenv from "dotenv";
import {IMessageService} from "@/modules/message/interfaces/IMessageService";
import {ConsoleMessageService} from "@/modules/message/ConsoleMessageService";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {OpenAIService} from "@/modules/ai/OpenAIService";
import {IMessage} from "@/modules/message/interfaces/IMessage";
dotenv.config();
async function main() {
    const messageService: IMessageService = new ConsoleMessageService();
    console.log("ConsoleMessageService запущен. Введите сообщения ниже.");

    const key = process.env.OPENAI_API_KEY;
    if (!key) {
        console.error("ERROR: AI_SERVICE_TYPE=openai, но OPENAI_API_KEY не найден в .env");
        process.exit(1);
    }
    const aiService = new OpenAIService(key);
    console.log("Используем OpenAIService (ChatGPT) для ответов.");

    messageService.onMessage(async (msg: IMessage) => {
        // Если пользователь ввёл «exit», завершаем процесс
        if (msg.content.toLowerCase() === "exit") {
            console.log("Получена команда exit. Завершаю работу.");
            process.exit(0);
        }


        try {
            const aiResponse = await aiService.sendTextPrompt(msg.content);
            // Отправляем ответ обратно через messageService
            await messageService.sendText(msg.from, aiResponse.text);
        } catch (err: any) {
            console.error("Ошибка при вызове AI:", err.message || err);
            await messageService.sendText(msg.from, "Произошла ошибка при обработке запроса.");
        }
    });
}

// Запуск
main().catch((e) => {
    console.error("Fatal error:", e);
    process.exit(1);
});