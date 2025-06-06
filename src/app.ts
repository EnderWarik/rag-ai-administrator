import * as dotenv from "dotenv";
import {GraphController} from "@/modules/lang-graph/GraphController";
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
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import PromptGenerator from "@/modules/lang-graph/PromptGenerator";
import {MemoryExtractor} from "@/modules/memory/MemoryExtractor";
import {createMemoryConfig} from "@/modules/memory/config/memoryConfig";
import {MemoryManager} from "@/modules/memory/MemoryManager";
import {ShortTermMemory} from "@/modules/memory/ShortTermMemory";
import {ConversationRepository} from "@/modules/db/repositories/ConversationRepository";
import {AppDataSource} from "@/modules/db/AppDataSource";
import {QdrantMemoryStorage} from "@/modules/memory/QdrantMemoryStorage";

//todo: выпилить vite
dotenv.config();

async function main() {
    //todo: разделить модули на программные и внешние
    appLogger.debug("Приложение начало работу");
    await AppDataSource.initialize();
    setupGlobalErrorHandling();

    validateEnvKeys(["OPENAI_API_KEY", "AI_CONFIG_PATH"]);

    const configManager = new AIConfigManager(process.env.AI_CONFIG_PATH!);
    const config = configManager.getConfig()

    const messageService: IInputMessageAdapter = new ConsoleAdapter();

    //todo: продумать смену openai
    //todo: продумать 1 чат = 1 клиент
    const aiModel: IAIModel = new OpenAIModel(process.env.OPENAI_API_KEY!, config);
    const model = aiModel.getModel();

    const toolsManager = new ToolsManager(config);
    toolsManager.registerFunctionHandlers({
        getCurrentTime,
        connectOperator
    });

    const memoryConfig = createMemoryConfig();


    const repository = new ConversationRepository()
    // Краткосрочная память (SQLite)
    const shortTermMemory = new ShortTermMemory(repository);

    const qdrantMemoryStorage = new QdrantMemoryStorage(
        process.env.OPENAI_API_KEY!,
        process.env.QDRANT_URL!,
        process.env.QDRANT_API_KEY
    );


    // } else if (memoryConfig.longTerm.enabled) {
    //     longTermStorage = new VectorMemoryStorage(
    //         process.env.OPENAI_API_KEY!,
    //         memoryConfig.longTerm.embeddingModel
    //     );
    // }

    const aiModelMemory: IAIModel = new OpenAIModel(process.env.OPENAI_API_KEY!, config);
    const memoryExtractor = new MemoryExtractor(aiModelMemory.getModel());

    const memoryManager = new MemoryManager(
        memoryConfig,
        memoryExtractor,
        qdrantMemoryStorage,
        shortTermMemory,
        model
    );

    const promptGenerator = new PromptGenerator(config, process.env.MODEL_PROMPT!)
    const controller = new GraphController({
        aiModel: model,
        config,
        toolsManager,
        promptGenerator,
        memoryManager,
        memoryConfig
    });


    const graph = controller.getGraphPromise()
    const messageManager = new MessageManager(graph);

    messageManager.registerInputAdapter(messageService);
    await messageManager.startAll();

    appLogger.debug("Приложение успешно инициализировано");
}

main().catch((error) => {
    appLogger.error("Глобальная ошибка", error);
    process.exit(1);
});