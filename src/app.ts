import * as dotenv from "dotenv";
import {GraphController, IInputMessageAdapter} from "@/modules/lang-graph/GraphController";
import {IAIModel} from "@/modules/ai/interfaces/IAIModel";
import {OpenAIModel} from "@/modules/ai/OpenAIModel";
import {appLogger} from "@/modules/logger/appLogger";
import {setupGlobalErrorHandling} from "@/modules/logger/composables/setupGlobalErrorHandling";
import {ConsoleAdapter} from "@/modules/adapters/ConsoleAdapter";
import {validateEnvKeys} from "@/utils/envValidator";
import {AIConfigManager} from "@/modules/config/AIConfigManager";
import {connectOperator, getCurrentTime} from "@/examples/functions";
import ToolsManager from "@/modules/lang-graph/ToolsManager";
import MessageManager from "@/modules/lang-graph/MessageManager";

dotenv.config();

async function main() {
    appLogger.info("Приложение начало работу");

    setupGlobalErrorHandling();

    validateEnvKeys(["OPENAI_API_KEY", "AI_CONFIG_PATH"]);

    const configManager = new AIConfigManager(process.env.AI_CONFIG_PATH!);
    const config = configManager.getConfig()

    const messageService: IInputMessageAdapter = new ConsoleAdapter();

    //todo: продумать смену openai
    const aiModel: IAIModel = new OpenAIModel(process.env.OPENAI_API_KEY!, config);
    const model = aiModel.getModel();
    
    const toolsManager = new ToolsManager(config);
    toolsManager.registerFunctionHandlers({
        getCurrentTime,
        connectOperator
    });


    const controller = new GraphController({
        aiModel: model,
        config,
        toolsManager
    });


    const graph = controller.getGraphPromise()
    const messageManager = new MessageManager(graph);

    messageManager.registerInputAdapter(messageService);
    await messageManager.startAll();

    appLogger.info("Приложение успешно инициализировано");
}

main().catch((error) => {
    appLogger.error("Глобальная ошибка", error);
    process.exit(1);
});