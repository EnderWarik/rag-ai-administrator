// import * as dotenv from "dotenv";
// import {GraphController, IInputMessageAdapter} from "@/modules/lang-graph/GraphController";
// import {IAIService} from "@/modules/ai/interfaces/IAIService";
// import {OpenAIService} from "@/modules/ai/OpenAIService";
// import {appLogger} from "@/modules/logger/appLogger";
// import {setupGlobalErrorHandling} from "@/modules/logger/composables/setupGlobalErrorHandling";
// import {ConsoleAdapter} from "@/modules/adapters/ConsoleAdapter";
// import {validateEnvKeys} from "@/utils/envValidator";
//
// dotenv.config();
//
// async function main() {
//     appLogger.info("Приложение начало работу");
//
//     setupGlobalErrorHandling();
//
//     validateEnvKeys(["OPENAI_API_KEY"]);
//
//     const messageService: IInputMessageAdapter = new ConsoleAdapter();
//     const aiService: IAIService = new OpenAIService(process.env.OPENAI_API_KEY!);
//
//     const controller = new GraphController({
//         aiService,
//         configPath: process.env.AI_CONFIG_PATH!
//     });
//
//     controller.registerInputAdapter(messageService);
//     await controller.startAll();
//
//     appLogger.info("Приложение успешно инициализировано");
// }
//
// main().catch((error) => {
//     appLogger.error("Глобальная ошибка", error);
//     process.exit(1);
// });