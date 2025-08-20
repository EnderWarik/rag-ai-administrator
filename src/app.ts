import * as dotenv from "dotenv";
import {GraphController} from "@/modules/lang-graph/GraphController";
import {IAIModel} from "@/modules/ai/interfaces/IAIModel";
import ToolsManager from "@/modules/lang-graph/ToolsManager";
import PromptGenerator from "@/modules/lang-graph/PromptGenerator";
import {MemoryExtractor} from "@/modules/memory/MemoryExtractor";
import {MemoryManager} from "@/modules/memory/MemoryManager";
import {initDataSource} from "@/modules/db/AppDataSource";
import {QdrantMemoryStorage} from "@/modules/memory/QdrantMemoryStorage";
import {SummaryService} from "@/modules/db/services/summary/SummaryService";
import {ConversationService} from "@/modules/db/services/conversation/ConversationService";
import {ShortTermMemory} from "@/modules/memory/short/ShortTermMemory";
import {TelegramAdapter} from "@/modules/adapters/telegram/TelegramAdapter";
import {ErrorHandler} from "@/modules/logger/ErrorHandler";
import {UserService} from "@/modules/db/services/user/UserService";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {DomainEvents} from "@/modules/events/DomainEvents";
import {connect_operator} from "@/examples/functions/connectOperator";
import {EnvConfigManager} from "@/modules/config/EnvConfigManager";
import {RabbitMQService} from "@/modules/queue/RabbitMQService";
import {TelegramMessageHandler} from "@/modules/adapters/telegram/TelegramMessageHandler";
import {MessageBuilder} from "@/modules/message/MessageBuilder";
import {MessageBuffer} from "@/modules/message/MessageBuffer";
import {MessageProcessor} from "@/modules/message/MessageProcessor";
import {MessageQueueService} from "@/modules/message/MessageQueueService";
import {MessageConverter} from "@/modules/message/MessageConverter";
import {RabbitMQLoadBalancer} from "@/modules/queue/RabbitMQLoadBalancer";
import {MessageHandler} from "@/modules/message/MessageHandler";
import {AIConfigManager} from "@/modules/config/AIConfigManager";
import {AIProcessor} from "@/modules/lang-graph/AIProcessor";
import {IAdminService} from "@/modules/admin/IAdminService";
import {PlatformEnum} from "@/modules/message/interfaces/IMessage";
import {TelegramAdminService} from "@/modules/admin/TelegramAdminService";
import {AdapterManager} from "@/modules/adapters/AdapterManager";
import {AIMessage} from "@langchain/core/messages";
import {TelegramTypingIndicator} from "@/modules/adapters/telegram/TelegramTypingIndicator";
import {WhatsAppMessageHandler} from "@/modules/adapters/whatsapp/WhatsAppMessageHandler";
import {WhatsAppAdapter} from "@/modules/adapters/whatsapp/WhatsAppAdapter";
import {AIProviderFactory} from "@/modules/ai/AIProviderFactory";
import {
    book_appointment, cancel_booking,
    get_available_times,
    get_branches,
    get_categories, get_client_bookings,
    get_near_staff_slots, get_reschedule_slots,
    get_services,
    get_staff,
    initializeCascadingServices, reschedule_booking,
    save_name,
    save_phone,
    select_branch,
    select_category,
    select_service,
    select_staff, select_time
} from "@/modules/integrations/yadmin/BookingFlowFunctions";
import {YadminApiClientFactory} from "@/modules/integrations/yadmin/YadminApiClientFactory";
import {BookingContextService} from "@/modules/db/services/booking/BookingContextService";
import {SelectionParserService} from "@/modules/integrations/SelectionParserService";
import {AIDateParserService} from "@/modules/integrations/yadmin/AIDateParserService";
import {SlotAvailabilityService} from "@/modules/integrations/yadmin/SlotAvailabilityService";
import {WhatsAppTypingIndicator} from "@/modules/adapters/whatsapp/WhatsAppTypingIndicator";
import {UniversalTypingIndicatorManager} from "@/modules/message/UniversalTypingIndicatorManager";


// import {
//     book_appointment,
//     cancel_booking, connect_operator,
//     get_available_times, get_available_times_for_reschedule, get_client_bookings,
//     select_branch,
//     select_category,
//     select_service,
//     select_staff,
//     update_booking
// } from "@/modules/integrations/y2clients/BookingFlowFunctions";


dotenv.config();


async function main() {
    //todo: проверить необходимость всех энвов и конфига
    //todo: вынести все взаимодействия с энвам в конфиг


    const errorHandler = new ErrorHandler();
    errorHandler.setupGlobalErrorHandling();

    await initDataSource();


    const appLogger = LoggerFactory.create("app")
    appLogger.debug("Приложение начало работу");

    const envConfigManager = new EnvConfigManager()

    const userService = new UserService();

    //todo: сделать управление админ сервсом в другом месте
    const telegramAdmin = new TelegramAdminService(envConfigManager.getTelegramAdminConfig(), userService);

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


    //todo: подумать как можно избаватьбся от event-driven
    DomainEvents.subscribe("QRCodeGenerated", qr =>
        telegramAdmin.sendQRCode(qr, PlatformEnum.WHATSAPP)
    );

    const messageBuffer2 = new MessageBuffer(envConfigManager.getMessageBufferConfig(), messageProcessor)
    const whatsappMessageHandler = new WhatsAppMessageHandler(messageBuilder, messageBuffer2)
    const whatsappAdapter = new WhatsAppAdapter(envConfigManager.getWhatsAppAdapterConfig(), whatsappMessageHandler)

    whatsappAdapter.start()


    // PART 2

    const configManager = new AIConfigManager(envConfigManager.getAiConfigPath())
    //todo: слишком много где используется 1 конфиг, поправить
    const aiConfig = configManager.getConfig()

    const provider = aiConfig.model.provider;
    if (!provider) {
        throw new Error("Провайдер AI должен быть указан в конфигурации (model.provider)");
    }

    const aiProviderFactory = new AIProviderFactory()
    if (!aiProviderFactory.isProviderSupported(provider)) {
        throw new Error(`Неподдерживаемый провайдер: ${provider}. Доступные: ${aiProviderFactory.getAvailableProviders().join(', ')}`);
    }

    const aiModel: IAIModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
    const model = aiModel.getModel();

    const toolsManager = new ToolsManager(aiConfig);
    toolsManager.registerFunctionHandlers({
        save_name,
        save_phone,
        connect_operator,
        get_branches,
        select_branch,
        get_categories,
        select_category,
        get_services,
        select_service,
        get_staff,
        select_staff,
        get_near_staff_slots,
        get_available_times,
        select_time,
        book_appointment,
        get_client_bookings,
        cancel_booking,
        get_reschedule_slots,
        reschedule_booking
    });

    const conversationService = new ConversationService();
    const summaryService = new SummaryService();

    const shortTermMemory = new ShortTermMemory(conversationService, summaryService);

    const qdrantMemoryStorage = new QdrantMemoryStorage(envConfigManager.getQdrantConfig());

    //todo: влзвращает иногда с md форматом, мб пересадить на openAI
    const aiModelMemory: IAIModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
    const memoryExtractor = new MemoryExtractor(aiModelMemory.getModel());

    const memoryManager = new MemoryManager(
        aiConfig.memory,
        memoryExtractor,
        qdrantMemoryStorage,
        shortTermMemory,
        model
    );

    const yAdminApi = YadminApiClientFactory.create(envConfigManager.getYAdminApiConfig())
    // const branchs = await yAdminApi.getCompanies()

    const promptGenerator = new PromptGenerator(aiConfig)
    const controller = new GraphController({
        aiModel: model,
        toolsManager,
        promptGenerator,
        memoryManager,
        memoryConfig: aiConfig.memory
    });


    const aiProcessor = new AIProcessor(controller.getGraphPromise())

    const adapterManager = new AdapterManager()
    adapterManager.registerAdapter(PlatformEnum.TELEGRAM, telegramAdapter)

    //todo: подумать как можно избаватьбся от event-driven
    DomainEvents.subscribe("OperatorReply", ({user, text}) => {
            adapterManager.sendMessage(user.platform, user.chatId, text)
            memoryManager.saveMessage(
                user.id.toString(),
                user.platform,
                new AIMessage(text)
            );
        }
    );

    DomainEvents.subscribe("QueueMetric", (data) => {
        telegramAdmin.sendStatistics(data)
    });

    const messageHandler = new MessageHandler(aiProcessor, telegramAdmin, userService, memoryManager, adapterManager)

    const loadBalancer = new RabbitMQLoadBalancer(messageHandler, envConfigManager.getLoadBalancerConfig())

    await loadBalancer.start()


    adapterManager.registerAdapter(PlatformEnum.WHATSAPP, whatsappAdapter)

    // todo: длбавить чтоыбы стопалось все
    // errorHandler.setManager(messageManager)

    const typingManager = new UniversalTypingIndicatorManager()
    const telegramTyping = new TelegramTypingIndicator(telegramAdapter.bot)
    const whatsappTyping = new WhatsAppTypingIndicator(whatsappAdapter.getClient())

    typingManager.registerIndicator(PlatformEnum.TELEGRAM, telegramTyping);
    typingManager.registerIndicator(PlatformEnum.WHATSAPP, whatsappTyping);






    const bookingService = new BookingContextService()

    const aiModelParserSelecting: IAIModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
    const selectionParserService = new SelectionParserService(aiModelParserSelecting.getModel())

    const aiModelParserSelectingDate: IAIModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
    const aIDateParserService = new AIDateParserService(aiModelParserSelectingDate.getModel())


    const aiModelSlot: IAIModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
    const slotChecker = new SlotAvailabilityService(aiModelSlot.getModel());
    initializeCascadingServices(bookingService, yAdminApi, selectionParserService, aIDateParserService, slotChecker)
    // const yClientsApi = new YClientsAPI(envConfigManager.getYClientsConfig())
    // const yClientsDataFetcher = new YClientsDataFetcher(yClientsApi)

    // const jsonCacheService = new JsonCacheService(yClientsDataFetcher)

    // const bookingService = new BookingContextService()

    // const aiModelParserSelecting: IAIModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
    // const selectionParserService = new SelectionParserService(aiModelParserSelecting.getModel())

    // const aiModelParserSelectingDate: IAIModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
    // const aIDateParserService = new AIDateParserService(aiModelParserSelectingDate.getModel())
    // initializeCascadingServices(jsonCacheService,bookingService,yClientsApi, selectionParserService, aIDateParserService)


    //todo: почистить миграции
    //todo: использовать messageTypeEnum
    appLogger.debug("Приложение успешно инициализировано");
}

main().catch((error) => {
    const appLogger = LoggerFactory.create("app")
    appLogger.error("Глобальная ошибка, завершение программа", error);
    process.exit(1);
});

//todo: добавить возможность добавлять коммент к записи



// async function fetchData() {
//     const envConfigManager = new EnvConfigManager()
//     const yClientsApi = new YClientsAPI(envConfigManager.getYClientsConfig())
//     const yClientsDataFetcher = new YClientsDataFetcher(yClientsApi)
//
//     const jsonCacheService = new JsonCacheService(yClientsDataFetcher)
//     await jsonCacheService.syncAll()
// }

// fetchData().then()