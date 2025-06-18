import * as dotenv from "dotenv";
import {GraphController} from "@/modules/lang-graph/GraphController";
import {IAIModel} from "@/modules/ai/interfaces/IAIModel";
import {OpenAIModel} from "@/modules/ai/OpenAIModel";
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
import {TelegramAdminService} from "@/modules/adapters/admin/TelegramAdminService";
import {ErrorHandler} from "@/modules/logger/ErrorHandler";
import {UserService} from "@/modules/db/services/user/UserService";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {DomainEvents} from "@/modules/events/DomainEvents";
import {PlatformEnum} from "@/modules/adapters/interfaces/IMessage";
import {IAdminService} from "@/modules/adapters/interfaces/IAdminService";
import {connectOperator} from "@/examples/functions/connectOperator";
import {EnvConfigManager} from "@/modules/config/EnvConfigManager";
import {RabbitMQService} from "@/modules/queue/RabbitMQService";
import {TelegramMessageHandler} from "@/modules/adapters/telegram/TelegramMessageHandler";
import {MessageBuilder} from "@/modules/message/MessageBuilder";
import {MessageBuffer} from "@/modules/message/MessageBuffer";
import {MessageProcessor} from "@/modules/message/MessageProcessor";
import {MessageQueueService} from "@/modules/message/MessageQueueService";
import {MessageConverter} from "@/modules/message/MessageConverter";
import {RabbitMQLoadBalancer} from "@/modules/queue/RabbitMQLoadBalancer";

dotenv.config();

async function main() {
    //todo: проверить необходимость всех энвов
    //
    // validateEnvKeys(["TELEGRAM_ADMIN_BOT_TOKEN", "TELEGRAM_ADMIN_GROUP_ID", "TELEGRAM_QR_TOPIC_ID"]);
    // const telegramAdminConfig = {
    //     botToken: process.env.TELEGRAM_ADMIN_BOT_TOKEN!,
    //     adminGroupChatId: process.env.TELEGRAM_ADMIN_GROUP_ID!,
    //     qrCodeTopicId: parseInt(process.env.TELEGRAM_QR_TOPIC_ID || '0') || undefined,
    //     errorTopicId: parseInt(process.env.TELEGRAM_ERROR_TOPIC_ID || '0') || undefined,
    //     operatorNotificationHelpUserTopicId: parseInt(process.env.TELEGRAM_OPERATOR_NOTIFICATION_HELP_USER_TOPIC_ID || '0') || undefined,
    //
    //     // adminUserIds: [
    //     //     process.env.TELEGRAM_ADMIN_USER_ID!, // ID главного админа
    //     // ]
    // };
    //
    // const telegramAdmin = new TelegramAdminService(telegramAdminConfig);
    //
    // LoggerFactory.setAdminService(telegramAdmin)

    regHandlers(telegramAdmin)
    const appLogger = LoggerFactory.create("app")
    //todo: добавить алерт топик
    appLogger.debug("Приложение начало работу");
    await initDataSource();

    const errorHandler = new ErrorHandler();
    errorHandler.setupGlobalErrorHandling();

    // validateEnvKeys(["OPENAI_API_KEY", "QDRANT_URL", "QDRANT_API_KEY", "TELEGRAM_BOT_TOKEN"]);

    // const configManager = new AIConfigManager(process.env.AI_CONFIG_PATH);
    // const config = configManager.getConfig()

    // const messageService: IInputMessageAdapter = new ConsoleAdapter();

    //todo: продумать смену openai
    const aiModel: IAIModel = new OpenAIModel(process.env.OPENAI_API_KEY!, config);
    const model = aiModel.getModel();

    const toolsManager = new ToolsManager(config);
    toolsManager.registerFunctionHandlers({
        phone_client,
        connectOperator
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


    const telegramAdapter = new TelegramAdapter(process.env.TELEGRAM_BOT_TOKEN!, memoryManager);


    const userService = new UserService();
    const messageManager = new MessageManager(graph, telegramAdmin, userService, memoryManager);
    const whatsappAdapter = new WhatsAppAdapter({
            sessionPath: './whatsapp-session',
            qrCodeInTerminal: true,
            allowedNumbers: [],
        },
        memoryManager);

    messageManager.registerInputAdapter(telegramAdapter);
    // messageManager.registerInputAdapter(messageService);
    messageManager.registerInputAdapter(whatsappAdapter)
    messageManager.startAll();

    errorHandler.setManager(messageManager)

    appLogger.debug("Приложение успешно инициализировано");
}

// main().catch((error) => {
//     const appLogger = LoggerFactory.createWithAdminNotifier("app")
//     appLogger.error("Глобальная ошибка, завершение программа", error);
//     process.exit(1);
// });

function regHandlers(adminService: IAdminService) {
    DomainEvents.subscribe("QRCodeGenerated", qr =>
        adminService.sendQRCode(qr, PlatformEnum.WHATSAPP)
    );
}


async function main2() {

    const appLogger = LoggerFactory.create("app")

    const envConfigManager = new EnvConfigManager()

    //todo: сделать управление админ сервсом в другом месте
    const telegramAdmin = new TelegramAdminService(envConfigManager.getTelegramAdminConfig());

    LoggerFactory.setAdminService(telegramAdmin)

    const rabbitMq = new RabbitMQService(envConfigManager.getRabbitMQConfig())
    await rabbitMq.connect()

    const messageQueue = new MessageQueueService(rabbitMq)
    const messageConvertor = new MessageConverter()
    const messageProcessor = new MessageProcessor(messageQueue, messageConvertor)
    const messageBuffer = new MessageBuffer(envConfigManager.getMessageBufferConfig(), messageProcessor)


    const messageBuilder = new MessageBuilder()
    const telegramMessageHandler = new TelegramMessageHandler(messageBuffer, messageBuilder)

    const telegramAdapter = new TelegramAdapter(envConfigManager.getTelegramBotToken())

    telegramAdapter.start()
    telegramMessageHandler.setBot(telegramAdapter.bot)
    telegramMessageHandler.setupHandlers()


    // const messageBuffer2 = new MessageBuffer(envConfigManager.getMessageBufferConfig(), messageProcessor)
    // const whatsappMessageHandler = new WhatsAppMessageHandler(messageBuilder, messageBuffer2)
    // const whatsappAdapter = new WhatsAppAdapter(envConfigManager.getWhatsAppAdapterConfig(), whatsappMessageHandler)
    //
    // whatsappAdapter.start()


    // PART 2

    const loadBalancer = new RabbitMQLoadBalancer()

}

main2().catch((error) => {
    const appLogger = LoggerFactory.create("app")
    appLogger.error("Глобальная ошибка, завершение программа", error);
    process.exit(1);
});