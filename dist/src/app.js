"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv = __importStar(require("dotenv"));
const GraphController_1 = require("./modules/lang-graph/GraphController");
const ToolsManager_1 = __importDefault(require("./modules/lang-graph/ToolsManager"));
const PromptGenerator_1 = __importDefault(require("./modules/lang-graph/PromptGenerator"));
const MemoryExtractor_1 = require("./modules/memory/MemoryExtractor");
const MemoryManager_1 = require("./modules/memory/MemoryManager");
const AppDataSource_1 = require("./modules/db/AppDataSource");
const QdrantMemoryStorage_1 = require("./modules/memory/QdrantMemoryStorage");
const SummaryService_1 = require("./modules/db/services/summary/SummaryService");
const ConversationService_1 = require("./modules/db/services/conversation/ConversationService");
const ShortTermMemory_1 = require("./modules/memory/short/ShortTermMemory");
const TelegramAdapter_1 = require("./modules/adapters/telegram/TelegramAdapter");
const ErrorHandler_1 = require("./modules/logger/ErrorHandler");
const UserService_1 = require("./modules/db/services/user/UserService");
const LoggerFactory_1 = require("./modules/logger/LoggerFactory");
const DomainEvents_1 = require("./modules/events/DomainEvents");
const EnvConfigManager_1 = require("./modules/config/EnvConfigManager");
const RabbitMQService_1 = require("./modules/queue/RabbitMQService");
const TelegramMessageHandler_1 = require("./modules/adapters/telegram/TelegramMessageHandler");
const MessageBuilder_1 = require("./modules/message/MessageBuilder");
const MessageBuffer_1 = require("./modules/message/MessageBuffer");
const MessageProcessor_1 = require("./modules/message/MessageProcessor");
const MessageQueueService_1 = require("./modules/message/MessageQueueService");
const MessageConverter_1 = require("./modules/message/MessageConverter");
const RabbitMQLoadBalancer_1 = require("./modules/queue/RabbitMQLoadBalancer");
const MessageHandler_1 = require("./modules/message/MessageHandler");
const AIConfigManager_1 = require("./modules/config/AIConfigManager");
const AIProcessor_1 = require("./modules/lang-graph/AIProcessor");
const IMessage_1 = require("./modules/message/interfaces/IMessage");
const TelegramAdminService_1 = require("./modules/admin/TelegramAdminService");
const AdapterManager_1 = require("./modules/adapters/AdapterManager");
const messages_1 = require("@langchain/core/messages");
const TypingIndicatorManager_1 = require("./modules/adapters/telegram/TypingIndicatorManager");
const WhatsAppMessageHandler_1 = require("./modules/adapters/whatsapp/WhatsAppMessageHandler");
const WhatsAppAdapter_1 = require("./modules/adapters/whatsapp/WhatsAppAdapter");
const AIProviderFactory_1 = require("./modules/ai/AIProviderFactory");
const BookingFlowFunctions_1 = require("./modules/integrations/yadmin/BookingFlowFunctions");
const YadminApiClientFactory_1 = require("./modules/integrations/yadmin/YadminApiClientFactory");
const BookingContextService_1 = require("./modules/db/services/booking/BookingContextService");
const SelectionParserService_1 = require("./modules/integrations/SelectionParserService");
const AIDateParserService_1 = require("./modules/integrations/yadmin/AIDateParserService");
const SlotAvailabilityService_1 = require("./modules/integrations/yadmin/SlotAvailabilityService");
// import {
//     book_appointment,
//     cancel_booking, connect_operator,
//     get_available_times, get_available_times_for_reschedule, get_client_bookings,
//     select_branch,
//     select_category,
//     select_service,
//     select_staff,
//     update_booking
// } from "./modules/integrations/y2clients/BookingFlowFunctions";
dotenv.config();
function main() {
    return __awaiter(this, void 0, void 0, function* () {
        //todo: проверить необходимость всех энвов и конфига
        //todo: вынести все взаимодействия с энвам в конфиг
        const errorHandler = new ErrorHandler_1.ErrorHandler();
        errorHandler.setupGlobalErrorHandling();
        yield (0, AppDataSource_1.initDataSource)();
        const appLogger = LoggerFactory_1.LoggerFactory.create("app");
        appLogger.debug("Приложение начало работу");
        const envConfigManager = new EnvConfigManager_1.EnvConfigManager();
        const userService = new UserService_1.UserService();
        //todo: сделать управление админ сервсом в другом месте
        const telegramAdmin = new TelegramAdminService_1.TelegramAdminService(envConfigManager.getTelegramAdminConfig(), userService);
        LoggerFactory_1.LoggerFactory.setAdminService(telegramAdmin);
        const rabbitMq = new RabbitMQService_1.RabbitMQService(envConfigManager.getRabbitMQConfig());
        yield rabbitMq.connect();
        const messageQueue = new MessageQueueService_1.MessageQueueService(rabbitMq);
        const messageConvertor = new MessageConverter_1.MessageConverter();
        const messageProcessor = new MessageProcessor_1.MessageProcessor(messageQueue, messageConvertor);
        const messageBuffer = new MessageBuffer_1.MessageBuffer(envConfigManager.getMessageBufferConfig(), messageProcessor);
        const messageBuilder = new MessageBuilder_1.MessageBuilder();
        const telegramMessageHandler = new TelegramMessageHandler_1.TelegramMessageHandler(messageBuffer, messageBuilder);
        const telegramAdapter = new TelegramAdapter_1.TelegramAdapter(envConfigManager.getTelegramBotToken());
        telegramAdapter.start();
        telegramMessageHandler.setBot(telegramAdapter.bot);
        telegramMessageHandler.setupHandlers();
        //todo: подумать как можно избаватьбся от event-driven
        DomainEvents_1.DomainEvents.subscribe("QRCodeGenerated", qr => telegramAdmin.sendQRCode(qr, IMessage_1.PlatformEnum.WHATSAPP));
        const messageBuffer2 = new MessageBuffer_1.MessageBuffer(envConfigManager.getMessageBufferConfig(), messageProcessor);
        const whatsappMessageHandler = new WhatsAppMessageHandler_1.WhatsAppMessageHandler(messageBuilder, messageBuffer2);
        const whatsappAdapter = new WhatsAppAdapter_1.WhatsAppAdapter(envConfigManager.getWhatsAppAdapterConfig(), whatsappMessageHandler);
        whatsappAdapter.start();
        // PART 2
        const configManager = new AIConfigManager_1.AIConfigManager(envConfigManager.getAiConfigPath());
        //todo: слишком много где используется 1 конфиг, поправить
        const aiConfig = configManager.getConfig();
        const provider = aiConfig.model.provider;
        if (!provider) {
            throw new Error("Провайдер AI должен быть указан в конфигурации (model.provider)");
        }
        const aiProviderFactory = new AIProviderFactory_1.AIProviderFactory();
        if (!aiProviderFactory.isProviderSupported(provider)) {
            throw new Error(`Неподдерживаемый провайдер: ${provider}. Доступные: ${aiProviderFactory.getAvailableProviders().join(', ')}`);
        }
        const aiModel = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
        const model = aiModel.getModel();
        const toolsManager = new ToolsManager_1.default(aiConfig);
        toolsManager.registerFunctionHandlers({
            save_name: BookingFlowFunctions_1.save_name,
            save_phone: BookingFlowFunctions_1.save_phone,
            connect_operator: BookingFlowFunctions_1.connect_operator,
            get_branches: BookingFlowFunctions_1.get_branches,
            select_branch: BookingFlowFunctions_1.select_branch,
            get_categories: BookingFlowFunctions_1.get_categories,
            select_category: BookingFlowFunctions_1.select_category,
            get_services: BookingFlowFunctions_1.get_services,
            select_service: BookingFlowFunctions_1.select_service,
            get_staff: BookingFlowFunctions_1.get_staff,
            select_staff: BookingFlowFunctions_1.select_staff,
            get_near_staff_slots: BookingFlowFunctions_1.get_near_staff_slots,
            get_available_times: BookingFlowFunctions_1.get_available_times,
            select_time: BookingFlowFunctions_1.select_time,
            book_appointment: BookingFlowFunctions_1.book_appointment,
            get_client_bookings: BookingFlowFunctions_1.get_client_bookings,
            cancel_booking: BookingFlowFunctions_1.cancel_booking,
            get_reschedule_slots: BookingFlowFunctions_1.get_reschedule_slots,
            reschedule_booking: BookingFlowFunctions_1.reschedule_booking
        });
        const conversationService = new ConversationService_1.ConversationService();
        const summaryService = new SummaryService_1.SummaryService();
        const shortTermMemory = new ShortTermMemory_1.ShortTermMemory(conversationService, summaryService);
        const qdrantMemoryStorage = new QdrantMemoryStorage_1.QdrantMemoryStorage(envConfigManager.getQdrantConfig());
        //todo: влзвращает иногда с md форматом, мб пересадить на openAI
        const aiModelMemory = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
        const memoryExtractor = new MemoryExtractor_1.MemoryExtractor(aiModelMemory.getModel());
        const memoryManager = new MemoryManager_1.MemoryManager(aiConfig.memory, memoryExtractor, qdrantMemoryStorage, shortTermMemory, model);
        const yAdminApi = YadminApiClientFactory_1.YadminApiClientFactory.create(envConfigManager.getYAdminApiConfig());
        // const branchs = await yAdminApi.getCompanies()
        const promptGenerator = new PromptGenerator_1.default(aiConfig);
        const controller = new GraphController_1.GraphController({
            aiModel: model,
            toolsManager,
            promptGenerator,
            memoryManager,
            memoryConfig: aiConfig.memory
        });
        const aiProcessor = new AIProcessor_1.AIProcessor(controller.getGraphPromise());
        const adapterManager = new AdapterManager_1.AdapterManager();
        adapterManager.registerAdapter(IMessage_1.PlatformEnum.TELEGRAM, telegramAdapter);
        //todo: подумать как можно избаватьбся от event-driven
        DomainEvents_1.DomainEvents.subscribe("OperatorReply", ({ user, text }) => {
            adapterManager.sendMessage(user.platform, user.chatId, text);
            memoryManager.saveMessage(user.id.toString(), user.platform, new messages_1.AIMessage(text));
        });
        DomainEvents_1.DomainEvents.subscribe("QueueMetric", (data) => {
            telegramAdmin.sendStatistics(data);
        });
        const messageHandler = new MessageHandler_1.MessageHandler(aiProcessor, telegramAdmin, userService, memoryManager, adapterManager);
        const loadBalancer = new RabbitMQLoadBalancer_1.RabbitMQLoadBalancer(messageHandler, envConfigManager.getLoadBalancerConfig());
        yield loadBalancer.start();
        adapterManager.registerAdapter(IMessage_1.PlatformEnum.WHATSAPP, whatsappAdapter);
        // todo: длбавить чтоыбы стопалось все
        // errorHandler.setManager(messageManager)
        const typingManager = new TypingIndicatorManager_1.TypingIndicatorManager(telegramAdapter.bot);
        const bookingService = new BookingContextService_1.BookingContextService();
        const aiModelParserSelecting = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
        const selectionParserService = new SelectionParserService_1.SelectionParserService(aiModelParserSelecting.getModel());
        const aiModelParserSelectingDate = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
        const aIDateParserService = new AIDateParserService_1.AIDateParserService(aiModelParserSelectingDate.getModel());
        const aiModelSlot = aiProviderFactory.createModel(provider, envConfigManager.getAiToken(), aiConfig);
        const slotChecker = new SlotAvailabilityService_1.SlotAvailabilityService(aiModelSlot.getModel());
        (0, BookingFlowFunctions_1.initializeCascadingServices)(bookingService, yAdminApi, selectionParserService, aIDateParserService, slotChecker);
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
    });
}
main().catch((error) => {
    const appLogger = LoggerFactory_1.LoggerFactory.create("app");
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
