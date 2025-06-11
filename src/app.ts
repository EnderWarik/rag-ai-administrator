import * as dotenv from "dotenv";
import {GraphController} from "@/modules/lang-graph/GraphController";
import {IAIModel} from "@/modules/ai/interfaces/IAIModel";
import {OpenAIModel} from "@/modules/ai/OpenAIModel";
import {appLogger} from "@/modules/logger/appLogger";
import {validateEnvKeys} from "@/utils/envValidator";
import {AIConfigManager} from "@/modules/config/AIConfigManager";
import ToolsManager from "@/modules/lang-graph/ToolsManager";
import MessageManager from "@/modules/lang-graph/MessageManager";
import PromptGenerator from "@/modules/lang-graph/PromptGenerator";
import {MemoryExtractor} from "@/modules/memory/MemoryExtractor";
import {MemoryManager} from "@/modules/memory/MemoryManager";
import {initDataSource} from "@/modules/db/AppDataSource";
import {QdrantMemoryStorage} from "@/modules/memory/QdrantMemoryStorage";
import {SummaryService} from "@/modules/db/services/summary/SummaryService";
import {ConversationService} from "@/modules/db/services/conversation/ConversationService";
import {ShortTermMemory} from "@/modules/memory/short/ShortTermMemory";
import {TelegramAdapter} from "@/modules/adapters/telegram/TelegramAdapter";
import {phone_client} from "@/examples/functions/phoneClient";
import {WhatsAppAdapter} from "@/modules/adapters/whatsapp/WhatsAppAdapter";
import {TelegramAdminService} from "@/modules/adapters/telegram/TelegramAdminService";
import {ErrorHandler} from "@/modules/logger/ErrorHandler";

dotenv.config();

async function main() {
    //todo: проверить необходимость всех энвов

    appLogger.debug("Приложение начало работу");
    await initDataSource();

    const errorHandler = new ErrorHandler();
    errorHandler.setupGlobalErrorHandling();

    validateEnvKeys(["OPENAI_API_KEY", "QDRANT_URL", "QDRANT_API_KEY", "TELEGRAM_BOT_TOKEN"]);

    const configManager = new AIConfigManager(process.env.AI_CONFIG_PATH);
    const config = configManager.getConfig()

    // const messageService: IInputMessageAdapter = new ConsoleAdapter();

    //todo: продумать смену openai
    const aiModel: IAIModel = new OpenAIModel(process.env.OPENAI_API_KEY!, config);
    const model = aiModel.getModel();

    const toolsManager = new ToolsManager(config);
    toolsManager.registerFunctionHandlers({
        phone_client,
    });


    const conversationService = new ConversationService();
    const summaryService = new SummaryService();

    const shortTermMemory = new ShortTermMemory(conversationService, summaryService);

    const qdrantMemoryStorage = new QdrantMemoryStorage(
        process.env.OPENAI_API_KEY!,
        process.env.QDRANT_URL!,
        process.env.QDRANT_API_KEY
    );

    const aiModelMemory: IAIModel = new OpenAIModel(process.env.OPENAI_API_KEY!, config);
    const memoryExtractor = new MemoryExtractor(aiModelMemory.getModel());

    const memoryManager = new MemoryManager(
        config.memory,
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
        memoryConfig: config.memory
    });


    const graph = controller.getGraphPromise()


    const telegramAdapter = new TelegramAdapter(process.env.TELEGRAM_BOT_TOKEN!);

    validateEnvKeys(["TELEGRAM_ADMIN_BOT_TOKEN", "TELEGRAM_ADMIN_GROUP_ID", "TELEGRAM_QR_TOPIC_ID"]);
    const telegramAdminConfig = {
        botToken: process.env.TELEGRAM_ADMIN_BOT_TOKEN!, // Отдельный бот для админки
        adminGroupChatId: process.env.TELEGRAM_ADMIN_GROUP_ID!, // ID админ группы
        qrCodeTopicId: parseInt(process.env.TELEGRAM_QR_TOPIC_ID || '0') || undefined, // Топик для QR кодов
        createUserTopics: true,
        adminUserIds: [
            process.env.TELEGRAM_ADMIN_USER_ID!, // ID главного админа
            // Добавьте дополнительных админов
        ]
    };

    const telegramAdmin = new TelegramAdminService(telegramAdminConfig);
    await telegramAdmin.getOrCreateUserTopic("396272039", "telegram")

    const messageManager = new MessageManager(graph, telegramAdmin);
    const whatsappAdapter = new WhatsAppAdapter({
        sessionPath: './whatsapp-session',
        qrCodeInTerminal: true,
        allowedNumbers: [],
        telegramAdmin: telegramAdmin
    });

    messageManager.registerInputAdapter(telegramAdapter);
    // messageManager.registerInputAdapter(messageService);
    messageManager.registerInputAdapter(whatsappAdapter)
    messageManager.startAll();

    errorHandler.setManager(messageManager)

    appLogger.debug("Приложение успешно инициализировано");
}

main().catch((error) => {
    appLogger.error("Глобальная ошибка, завершение программа", error);
    process.exit(1);
});