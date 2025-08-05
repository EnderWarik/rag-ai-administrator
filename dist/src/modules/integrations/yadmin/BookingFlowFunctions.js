"use strict";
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
exports.selectBookingIdFromInput = exports.reschedule_booking = exports.get_reschedule_slots = exports.cancel_booking = exports.get_client_bookings = exports.book_appointment = exports.select_time = exports.get_available_times = exports.get_near_staff_slots = exports.select_staff = exports.get_staff = exports.select_service = exports.get_services = exports.select_category = exports.get_categories = exports.select_branch = exports.get_branches = exports.save_phone = exports.save_name = exports.connect_operator = void 0;
exports.initializeCascadingServices = initializeCascadingServices;
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
const UserService_1 = require("../../../modules/db/services/user/UserService");
const DIContainer_1 = require("../../../modules/di/DIContainer");
const BookingContextService_1 = require("../../../modules/db/services/booking/BookingContextService");
const SelectionParserService_1 = require("../../../modules/integrations/SelectionParserService");
const YadminApiClientFactory_1 = require("../../../modules/integrations/yadmin/YadminApiClientFactory");
const EnvConfigManager_1 = require("../../../modules/config/EnvConfigManager");
const YadminApiClient_1 = __importDefault(require("../../../modules/integrations/yadmin/YadminApiClient"));
const node_console_1 = __importDefault(require("node:console"));
const AIDateParserService_1 = require("../../../modules/integrations/yadmin/AIDateParserService");
const SlotAvailabilityService_1 = require("../../../modules/integrations/yadmin/SlotAvailabilityService");
const envConfigManager = new EnvConfigManager_1.EnvConfigManager();
const yAdminApi = YadminApiClientFactory_1.YadminApiClientFactory.create(envConfigManager.getYAdminApiConfig());
function initializeCascadingServices(contextService, yadminAPI, selectionParser, aIDateParserService, slotAvailabilityService) {
    DIContainer_1.DIContainer.register(SlotAvailabilityService_1.SlotAvailabilityService, slotAvailabilityService);
    DIContainer_1.DIContainer.register(SelectionParserService_1.SelectionParserService, selectionParser);
    DIContainer_1.DIContainer.register(BookingContextService_1.BookingContextService, contextService);
    DIContainer_1.DIContainer.register(YadminApiClient_1.default, yadminAPI);
    DIContainer_1.DIContainer.register(AIDateParserService_1.AIDateParserService, aIDateParserService);
}
const connect_operator = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    const logger = LoggerFactory_1.LoggerFactory.create("connect_operator");
    try {
        const urgencyTexts = {
            low: 'Обычный запрос',
            medium: 'Средней важности',
            high: 'Срочный вопрос'
        };
        const urgencyLevel = params.urgency || 'medium';
        logger.info("Запрос на соединение с оператором", {
            reason: params.reason,
            urgency: urgencyLevel,
            client_phone: params.client_phone
        });
        // В реальной системе здесь должна быть логика создания тикета
        // и уведомления управляющей
        let message = `🔔 Ваш запрос передан управляющей!\n\n`;
        message += `📋 **Причина обращения:** ${params.reason}\n`;
        message += `⚡ **Приоритет:** ${urgencyTexts[urgencyLevel]}\n`;
        if (params.client_phone) {
            message += `📞 **Контактный телефон:** ${params.client_phone}\n`;
        }
        message += `\n⏱️ **Время ожидания:** до 15 минут\n`;
        message += `💬 Управляющая свяжется с Вами в этом чате или по телефону.\n\n`;
        if (urgencyLevel === 'high') {
            message += `🚨 Из-за высокого приоритета Ваш запрос будет обработан в первую очередь.`;
        }
        else {
            message += `📝 А пока Вы ждете, можете продолжить пользоваться ботом для записи или просмотра услуг.`;
        }
        return {
            success: true,
            message,
            operator_request: {
                reason: params.reason,
                urgency: urgencyLevel,
                client_phone: params.client_phone,
                timestamp: new Date().toISOString(),
                status: 'pending'
            }
        };
    }
    catch (error) {
        logger.error("Ошибка соединения с оператором", error);
        return {
            success: false,
            error: "Не удалось передать запрос управляющей. Попробуйте позвонить напрямую: +7 (999) 123-45-67"
        };
    }
});
exports.connect_operator = connect_operator;
const save_name = (state, params) => __awaiter(void 0, void 0, void 0, function* () {
    node_console_1.default.log("Имя пользователя", params.name);
    const userService = new UserService_1.UserService();
    try {
        const existingUser = yield userService.findUser({
            id: parseFloat(state.userId),
            platform: state.platform
        });
        if (existingUser) {
            const updatedUser = yield userService.updateUser(existingUser.id, {
                firstName: params.name
            });
            return;
        }
        else {
            throw new Error(`Пользователя с ${state.userId} на ${state.platform} не существует`);
        }
    }
    catch (error) {
        node_console_1.default.error("Ошибка при сохранении имени пользователя:", error);
        throw error;
    }
});
exports.save_name = save_name;
const save_phone = (state, params) => __awaiter(void 0, void 0, void 0, function* () {
    node_console_1.default.log("Номер пользователя", params.phone);
    const userService = new UserService_1.UserService();
    try {
        const existingUser = yield userService.findUser({
            id: parseFloat(state.userId),
            platform: state.platform
        });
        const phoneRegex = /^\+7\d{10}$/;
        if (!phoneRegex.test(params.phone)) {
            return {
                success: false,
                message: "Телефон должен быть в формате +7##########"
            };
        }
        if (existingUser) {
            const updatedUser = yield userService.updateUser(existingUser.id, {
                phoneNumber: params.phone
            });
            return;
        }
        else {
            throw new Error(`Пользователя с ${state.userId} на ${state.platform} не существует`);
        }
    }
    catch (error) {
        node_console_1.default.error("Ошибка при сохранении номера телефона пользователя:", error);
        throw error;
    }
});
exports.save_phone = save_phone;
const get_branches = (context) => __awaiter(void 0, void 0, void 0, function* () {
    const logger = LoggerFactory_1.LoggerFactory.create("get_branch");
    try {
        const branches = yield yAdminApi.getCompanies();
        if (!branches.data) {
            return {
                success: false,
                needClarification: true,
                error: "Не удалось получить список филиалов",
                available_branches: branches
            };
        }
        let result = "**ДОСТУПНЫЕ ФИЛИАЛЫ**\n";
        for (const [index, branch] of branches.data.entries()) {
            result += `Филиал ID ${branch.yclients_id}\n`;
            result += `- Адресс: ${branch.city} ${branch.address}\n`;
            result += `- Режим работы: ${branch.schedule}\n\n`;
        }
        return {
            success: true,
            message: `Доступные филиалы филиал: ${result}`,
            next_step: "select_branch"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора филиала", error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
});
exports.get_branches = get_branches;
const select_branch = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("select_branch");
    try {
        const branches = yield yAdminApi.getCompanies();
        if (!branches.data) {
            return {
                success: false,
                needClarification: true,
                error: "Не удалось получить список филиалов",
                available_branches: branches
            };
        }
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const selectionParser = DIContainer_1.DIContainer.get(SelectionParserService_1.SelectionParserService);
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        let selectedBranchId = null;
        if (userInput) {
            let lastBotMessage = getLastBotMessage(context);
            const conversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10)
            };
            const selectionOptions = branches.data.map(b => ({ id: parseFloat(b.yclients_id), title: b.title, description: "" + b.city + b.address }));
            let parseResult = yield selectionParser.parseBranchSelection(userInput.toString(), selectionOptions, conversationContext);
            if (!parseResult.success || !parseResult.selectedId) {
                selectedBranchId = params.branch_id;
            }
            else {
                selectedBranchId = parseResult.selectedId;
            }
        }
        if (!selectedBranchId) {
            return {
                success: false,
                needClarification: true,
                error: "Не указан филиал",
                available_branches: branches
            };
        }
        node_console_1.default.log(selectedBranchId);
        const branch = branches.data.find(b => b.yclients_id.toString() === (selectedBranchId === null || selectedBranchId === void 0 ? void 0 : selectedBranchId.toString()));
        if (!branch) {
            return {
                success: false,
                error: "Филиал не найден."
            };
        }
        const savedContext = yield contextService.updateContext(context.userId, {
            branchId: selectedBranchId,
            categoryId: undefined,
            serviceId: [],
            staffId: undefined,
            selectedDate: undefined,
            selectedTime: undefined,
            stage: 'selecting_category'
        });
        node_console_1.default.log("Контекст обновлен", savedContext);
        return {
            success: true,
            message: `Выбран филиал: ${branch.yclients_id}\n📍 ${branch.address}\n\n `,
            next_step: "get_categories"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора филиала", error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
});
exports.select_branch = select_branch;
const get_categories = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("get_categories");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log("bookingContext", bookingContext);
        if (!(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.branchId)) {
            return {
                success: false,
                error: "Сначала выберите филиал."
            };
        }
        const categories = yield yAdminApi.getServiceCategories(bookingContext.branchId);
        if (!((_a = categories.data) === null || _a === void 0 ? void 0 : _a.length)) {
            return {
                success: false,
                error: "В этом филиале нет доступных категорий услуг."
            };
        }
        const categoriesString = categories.data
            .map((c) => `• ID:${c.yclients_id} TITLE:${c.booking_title || c.title}`)
            .join('\n');
        return {
            success: true,
            message: `Доступные категории услуг:\n${categoriesString} `,
            next_step: "select_category"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора филиала", error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
});
exports.get_categories = get_categories;
const select_category = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    const logger = LoggerFactory_1.LoggerFactory.create("select_category");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const selectionParser = DIContainer_1.DIContainer.get(SelectionParserService_1.SelectionParserService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log("bookingContext", bookingContext);
        if (!(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.branchId)) {
            return {
                success: false,
                error: "Сначала выберите филиал."
            };
        }
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        let selectedCategoryId = null;
        if (userInput) {
            const availableCategories = yield yAdminApi.getServiceCategories(bookingContext.branchId);
            const categoriesForParsing = (_b = availableCategories === null || availableCategories === void 0 ? void 0 : availableCategories.data) === null || _b === void 0 ? void 0 : _b.map(cat => ({
                id: cat.yclients_id,
                title: cat.booking_title || cat.title,
            }));
            if (!categoriesForParsing) {
                return {
                    success: false,
                    error: "Не удалось подготовить список услуг"
                };
            }
            let lastBotMessage = getLastBotMessage(context);
            const userService = new UserService_1.UserService();
            const existingUser = yield userService.findUser({
                id: parseFloat(bookingContext.userId),
                platform: context.platform
            });
            const conversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10),
                userName: existingUser === null || existingUser === void 0 ? void 0 : existingUser.firstName
            };
            let parseResult = yield selectionParser.parseCategorySelection(userInput.toString(), categoriesForParsing, conversationContext);
            if (!parseResult.success || !parseResult.selectedId) {
                return {
                    success: false,
                    needClarification: true,
                    error: parseResult.explanation
                };
            }
            else {
                selectedCategoryId = parseResult.selectedId;
            }
        }
        if (!selectedCategoryId) {
            return {
                success: false,
                needClarification: true,
                error: "Не указана категория"
            };
        }
        const savedContext = yield contextService.updateContext(context.userId, {
            categoryId: selectedCategoryId,
            serviceId: [],
            staffId: undefined,
            selectedDate: undefined,
            selectedTime: undefined,
            stage: 'selecting_service'
        });
        node_console_1.default.log("КОнтекст обновлен", savedContext);
        return {
            success: true,
            message: `Выбрана категория: ${selectedCategoryId}`,
            next_step: "get_services"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора категории", error);
        return {
            success: false,
            error: "Не удалось выбрать категорию."
        };
    }
});
exports.select_category = select_category;
const get_services = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("get_services");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log("bookingContext", bookingContext);
        if (!(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.categoryId) || !(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.branchId)) {
            return {
                success: false,
                error: "Сначала выберите категорию и филиал."
            };
        }
        const services = yield yAdminApi.getServices(bookingContext.branchId, bookingContext.categoryId);
        if (!((_a = services.data) === null || _a === void 0 ? void 0 : _a.length)) {
            return {
                success: false,
                error: "В этом филиале нет доступных услуг."
            };
        }
        const formattedServices = services.data.map(service => {
            const priceRange = !!service.price_min ? `${service.price_min}-${service.price_max}₽` : `до ${service.price_max}₽`;
            return {
                id: service.yclients_id,
                title: service.title,
                price: priceRange,
                duration: service.duration,
            };
        });
        const formattedServicesString = formattedServices
            .map((c) => `• ID: ${c.id} TITLE: ${c.title}`)
            .join('\n');
        return {
            success: true,
            message: `Доступные услуги: НАПИШИ КЛИЕНТУ ВСЕ ДОСТУПНЫЕ УСЛУГИ \n${formattedServicesString} `,
            next_step: "select_category"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора филиала", error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
});
exports.get_services = get_services;
const select_service = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("select_service");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const selectionParser = DIContainer_1.DIContainer.get(SelectionParserService_1.SelectionParserService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log("bookingContext", bookingContext);
        if (!(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.branchId) || !(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.categoryId)) {
            return {
                success: false,
                error: "Сначала выберите филиал и категорию."
            };
        }
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        let selectedServiceId = null;
        const availableServices = yield yAdminApi.getServices(bookingContext.branchId, bookingContext.categoryId);
        if (availableServices.data.length <= 0) {
            return {
                success: false,
                error: "Не удалось подготовить список услуг"
            };
        }
        if (userInput) {
            const servicesForParsing = availableServices.data.map(service => {
                const priceRange = !!service.price_min ? `${service.price_min}-${service.price_max}₽` : `до ${service.price_max}₽`;
                return {
                    id: service.yclients_id,
                    title: service.booking_title || service.title,
                    description: service.comment,
                    price: priceRange,
                };
            });
            const lastBotMessage = getLastBotMessage(context);
            const conversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10),
            };
            let parseResult = yield selectionParser.parseServiceSelection(userInput.toString(), servicesForParsing, conversationContext);
            if (!parseResult.success || !parseResult.selectedId) {
                return {
                    success: false,
                    needClarification: true,
                    error: parseResult.explanation
                };
            }
            else {
                selectedServiceId = parseResult.selectedId;
            }
        }
        if (!selectedServiceId) {
            return {
                success: false,
                needClarification: true,
                error: "Не указана услуга"
            };
        }
        const service = availableServices.data.find(s => {
            return s.yclients_id.toString() === (selectedServiceId === null || selectedServiceId === void 0 ? void 0 : selectedServiceId.toString());
        });
        if (!service) {
            return {
                success: false,
                error: "Услуга не найдена."
            };
        }
        if (service.yclients_category_id.toString() !== bookingContext.categoryId.toString()) {
            return {
                success: false,
                error: "Услуга не принадлежит выбранной категории."
            };
        }
        const savedContext = yield contextService.addServiceToContext(context.userId, selectedServiceId, "selecting_service");
        node_console_1.default.log("конекст обновлен", savedContext);
        const priceRange = !!service.price_min ? `${service.price_min}-${service.price_max}₽` : `до ${service.price_max}₽`;
        return {
            success: true,
            message: `Добавлена услуга: ${service.title}\n💰 Цена: ${priceRange}\n⏰ Длительность: ${service.duration ? service.duration / 60 : ""} мин\n\n`,
            next_step: "select_service"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора услуги", error);
        return {
            success: false,
            error: "Не удалось выбрать услугу."
        };
    }
});
exports.select_service = select_service;
const get_staff = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    const logger = LoggerFactory_1.LoggerFactory.create("get_staff");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const selectionParser = DIContainer_1.DIContainer.get(SelectionParserService_1.SelectionParserService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log("bookingContext", bookingContext);
        if (!(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.serviceId) || !(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.categoryId) || !(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.branchId)) {
            return {
                success: false,
                error: "Сначала выберите услугу и категорию и филиал."
            };
        }
        const staffs = yield yAdminApi.getStaffByServices(bookingContext.branchId, bookingContext.serviceId);
        if (staffs.data.length <= 0) {
            return {
                success: false,
                error: "Не удалось подготовить список мастеров"
            };
        }
        const formattedStaff = staffs.data.map((s) => ({
            id: s.yclients_id,
            name: s.name,
            specialization: s.specialization,
            rating: s.rating,
            services: s.services.map(service => ({
                id: service.yclients_id,
                title: service.title,
                duration: service.duration,
                price_min: service.price_min,
                price_max: service.price_max,
            }))
        }));
        const output = formattedStaff.map(staff => {
            const servicesText = staff.services.map(service => { var _a, _b; return `    • ${service.title} (ID: ${service.id}, длит: ${service.duration ? service.duration / 60 : ""} мин, цена: ${(_a = service.price_min) !== null && _a !== void 0 ? _a : '—'}–${(_b = service.price_max) !== null && _b !== void 0 ? _b : '—'})`; }).join('\n');
            return `👤 ${staff.name} (${staff.specialization}, рейтинг: ${staff.rating})
                  ID: ${staff.id}
                  Услуги:\n${servicesText}`;
        }).join('\n\n');
        const savedContext = yield contextService.updateContext(context.userId, {
            stage: "selecting_staff"
        });
        node_console_1.default.log("конекст обновлен", savedContext);
        return {
            success: true,
            message: `Получен список мастеров ${output}`,
            next_step: "select_service"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора услуги", error);
        return {
            success: false,
            error: "Не удалось выбрать услугу."
        };
    }
});
exports.get_staff = get_staff;
const select_staff = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("select_staff");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const selectionParser = DIContainer_1.DIContainer.get(SelectionParserService_1.SelectionParserService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log("bookingContext", bookingContext);
        if (!(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.serviceId) || !(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.branchId)) {
            return {
                success: false,
                error: "Сначала выберите услугу, филиал и сотрудника."
            };
        }
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        let selectedStaffId = null;
        const availableStaff = yield yAdminApi.getStaffByServices(bookingContext.branchId, bookingContext.serviceId);
        if (availableStaff.data.length <= 0) {
            return {
                success: false,
                error: "Не удалось подготовить список мастеров"
            };
        }
        if (userInput) {
            const staffForParsing = availableStaff.data.map(staff => ({
                id: staff.yclients_id,
                title: staff.name,
                s: staff.rating,
                specialization: staff.specialization,
            }));
            const lastBotMessage = getLastBotMessage(context);
            const conversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10), // Последние 6 сообщений
            };
            let parseResult = yield selectionParser.parseStaffSelection(userInput.toString(), staffForParsing, conversationContext);
            if (!parseResult.success || !parseResult.selectedId) {
                return {
                    success: false,
                    needClarification: true,
                    error: parseResult.explanation
                };
            }
            else {
                selectedStaffId = parseResult.selectedId;
            }
        }
        if (!selectedStaffId) {
            return {
                success: false,
                needClarification: true,
                error: "Не указан мастер"
            };
        }
        const staff = availableStaff.data.find(s => {
            return s.yclients_id.toString() === (selectedStaffId === null || selectedStaffId === void 0 ? void 0 : selectedStaffId.toString());
        });
        if (!staff) {
            return {
                success: false,
                error: "Сотрудник не найден."
            };
        }
        yield contextService.updateContext(context.userId, {
            staffId: selectedStaffId,
            stage: 'selecting_date'
        });
        return {
            success: true,
            message: `Выбран мастер: ${selectedStaffId}\n`,
            next_step: "get_near_staff_slots"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора мастера", error);
        return {
            success: false,
            error: "Не удалось выбрать мастера."
        };
    }
});
exports.select_staff = select_staff;
const get_near_staff_slots = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    const logger = LoggerFactory_1.LoggerFactory.create("get_near_staff_slots");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log("bookingContext", bookingContext);
        if (!(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.serviceId) || !(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.branchId) || !(bookingContext === null || bookingContext === void 0 ? void 0 : bookingContext.staffId)) {
            return {
                success: false,
                error: "Сначала выберите услугу фидиал и сотрудника"
            };
        }
        const staffForService = yield yAdminApi.getStaffServicesSlots(bookingContext.branchId, bookingContext.staffId, bookingContext.serviceId);
        if (!staffForService.data) {
            return {
                success: false,
                needClarification: true,
                error: "Нет доступных дней работы"
            };
        }
        const formatted = formatScheduleForAI(staffForService);
        yield contextService.updateContext(context.userId, {
            stage: 'selecting_date'
        });
        return {
            success: true,
            message: formatted,
            next_step: "select_available_dates"
        };
    }
    catch (error) {
        logger.error("Ошибка выбора мастера", error);
        return {
            success: false,
            error: "Не удалось выбрать мастера."
        };
    }
});
exports.get_near_staff_slots = get_near_staff_slots;
const get_available_times = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("get_available_times_with_ai");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const dateParser = DIContainer_1.DIContainer.get(AIDateParserService_1.AIDateParserService);
        const bookingContext = yield contextService.getContext(context.userId);
        if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId || !bookingContext.staffId) {
            return {
                success: false,
                error: "Не хватает данных для поиска времени."
            };
        }
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        if (!userInput) {
            return {
                success: false,
                error: "Нет сообщения от пользователя"
            };
        }
        const lastBotMessage = getLastBotMessage(context);
        const conversationContext = {
            lastBotMessage: lastBotMessage,
            lastUserMessage: userInput.toString(),
            messageHistory: context.messages.slice(-10),
        };
        node_console_1.default.log("conversationContext", conversationContext);
        const parsedDateResult = yield dateParser.parseDateAndTime(userInput === null || userInput === void 0 ? void 0 : userInput.toString(), conversationContext);
        if (!parsedDateResult.success || !parsedDateResult.date) {
            return {
                success: false,
                error: `Не удалось понять дату "${userInput.toString()}". ${parsedDateResult.error}`,
            };
        }
        const parsedDate = parsedDateResult.date;
        const today = new Date();
        today.setHours(3, 0, 0, 0);
        if (parsedDate < today) {
            return {
                success: false,
                error: "Нельзя записаться на прошедшую дату. Выберите другую дату."
            };
        }
        const targetDate = parsedDate.toString();
        const staffForService = yield yAdminApi.getStaffServicesSlots(bookingContext.branchId, bookingContext.staffId, bookingContext.serviceId, targetDate, 1);
        if (!staffForService.data) {
            return {
                success: false,
                needClarification: true,
                error: "Нет доступных дней работы"
            };
        }
        const scheduleText = formatScheduleForAI(staffForService, targetDate);
        yield contextService.updateContext(context.userId, {
            selectedDate: parsedDate,
            stage: 'selecting_time'
        });
        return {
            success: true,
            message: `Выберите подходящее время: ${scheduleText}`,
            next_step: "selecting_time"
        };
    }
    catch (error) {
        logger.error("Ошибка поиска времени с ИИ-парсингом", error);
        return {
            success: false,
            error: "Не удалось найти доступное время. Попробуйте позже."
        };
    }
});
exports.get_available_times = get_available_times;
const select_time = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("select_time");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const dateParser = DIContainer_1.DIContainer.get(AIDateParserService_1.AIDateParserService);
        // Получаем контекст записи
        const bookingContext = yield contextService.getContext(context.userId);
        if (!bookingContext || !bookingContext.selectedDate || bookingContext.stage !== 'selecting_time') {
            return {
                success: false,
                error: "Сначала выберите дату и получите доступное время."
            };
        }
        node_console_1.default.log("контекст,", bookingContext);
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        if (userInput) {
            const targetDate = bookingContext.selectedDate.toString();
            const availableSlots = yield yAdminApi.getStaffServicesSlots(bookingContext.branchId, bookingContext.staffId, bookingContext.serviceId, targetDate, 1);
            const scheduleText = formatScheduleForAI(availableSlots, targetDate);
            if (!availableSlots.data) {
                return {
                    success: false,
                    needClarification: true,
                    error: "Нет доступных дней работы"
                };
            }
            const lastBotMessage = getLastBotMessage(context);
            const conversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10),
            };
            node_console_1.default.log("conversationContext", conversationContext);
            let parseResult = yield dateParser.parseDateAndTime(userInput.toString(), conversationContext, scheduleText);
            if (!parseResult.success || !parseResult.time) {
                return {
                    success: false,
                    needClarification: true,
                    error: "Не удалось определить выбранное время",
                };
            }
            // // Находим соответствующий слот
            // const selectedSlot = availableSlots.find(slot => slot.id === parseResult.selectedId.toString());
            // if (selectedSlot) {
            //     selectedTime = selectedSlot.description;
            // }
            yield contextService.updateContext(context.userId, {
                selectedTime: parseResult.time,
                stage: 'ready_for_booking'
            });
            return {
                success: true,
                message: `Выбрано время: ${parseResult.time}\n\nТеперь укажите ваши данные для записи:\n- Имя\n- Телефон\n- Комментарий (необязательно)`,
                ready_for_booking: true,
                next_step: "book_appointment"
            };
        }
    }
    catch (error) {
        logger.error("Ошибка поиска времени с ИИ-парсингом", error);
        return {
            success: false,
            error: "Не удалось найти доступное время. Попробуйте позже."
        };
    }
});
exports.select_time = select_time;
const book_appointment = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("book_appointment");
    try {
        const contextService = DIContainer_1.DIContainer.get(BookingContextService_1.BookingContextService);
        const bookingContext = yield contextService.getContext(context.userId);
        node_console_1.default.log(bookingContext);
        if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId ||
            !bookingContext.staffId || !bookingContext.selectedDate) {
            return {
                success: false,
                error: "Не хватает данных для записи. Начните процесс заново."
            };
        }
        const selectedTime = bookingContext.selectedTime;
        if (!selectedTime) {
            return {
                success: false,
                error: "Не указано время записи."
            };
        }
        const selectedDate = new Date(bookingContext.selectedDate);
        const datetime = `${selectedDate.toISOString().split('T')[0]}T${selectedTime}+03:00`;
        const userService = new UserService_1.UserService();
        const user = yield userService.findUser({
            id: parseFloat(context.userId),
            platform: context.platform
        });
        let phoneNumber = params.client_phone;
        let name = params.client_name;
        if (user) {
            if (user.firstName)
                name = user.firstName;
            const phoneRegex = /^\+7\d{10}$/;
            if (user.phoneNumber) {
                if (!phoneRegex.test(user.phoneNumber)) {
                    const updatedUser = yield userService.updateUser(user.id, {
                        phoneNumber: phoneNumber
                    });
                }
                else {
                    phoneNumber = user.phoneNumber;
                }
            }
        }
        const bookingData = {
            phone: normalizePhoneNumber(phoneNumber),
            fullname: name,
            email: "nety@nety.ru",
            service_ids: bookingContext.serviceId,
            staff_id: bookingContext.staffId.toString(),
            datetime: datetime,
            comment: params.comment || "",
        };
        const result = yield yAdminApi.bookRecord(bookingContext.branchId, bookingData);
        node_console_1.default.log("result", result);
        if (!result.success || Array.isArray(result.data)) {
            return {
                success: false,
                error: result.error || "Не удалось создать запись"
            };
        }
        yield contextService.clearContext(context.userId);
        logger.info("Запись успешно создана", {
            booking_id: (_a = result.data) === null || _a === void 0 ? void 0 : _a.record_id,
            client_phone: params.client_phone,
            datetime: datetime
        });
        let messageText = "";
        messageText += "🎉 Запись создана успешно!\n";
        messageText += `📋 Номер записи: ${result.data.record_id}`;
        messageText += `📅 Дата и время: ${formatDateForUser(selectedDate)} в ${selectedTime}`;
        messageText += `🏢 Филиал: ${result.data.branch.name}`;
        messageText += `📍 Адрес: ${result.data.branch.address}`;
        messageText += ` ‍💼 Мастер: ${result.data.staff.name}`;
        for (const service of result.data.services) {
            messageText += `  💼 Услуга: ${service.title}`;
        }
        messageText += `💰 Стоимость: ${result.data.total_price} рублей`;
        messageText += `⏱️ Время: ${result.data.total_duration / 60} минут`;
        messageText += `👤 Клиент: ${params.client_name}`;
        messageText += `📞 Телефон: ${params.client_phone}`;
        messageText += `Ждем вас! 😊`;
        return {
            success: true,
            message: messageText,
        };
    }
    catch (error) {
        logger.error("Ошибка создания записи", error);
        return {
            success: false,
            error: "Не удалось создать запись. Попробуйте позже или обратитесь к администратору."
        };
    }
});
exports.book_appointment = book_appointment;
const get_client_bookings = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    const logger = LoggerFactory_1.LoggerFactory.create("get_client_bookings");
    try {
        const fetchResult = yield yAdminApi.getClientRecords(params.client_phone);
        if (!fetchResult.success) {
            return {
                success: false,
                error: fetchResult.error
            };
        }
        const bookings = fetchResult.data;
        if (Array.isArray(bookings) && bookings.length === 0 || (!Array.isArray(bookings) && bookings.records.length === 0)) {
            return {
                success: true,
                message: `У Вас пока нет записей`,
                bookings: []
            };
        }
        //@ts-ignore
        const formattedBookings = bookings.records.map((booking) => {
            var _a;
            return {
                address: (_a = booking.company) === null || _a === void 0 ? void 0 : _a.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum, s) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        });
        let message = `Вот Ваши записи:\n\n`;
        formattedBookings.forEach((booking, index) => {
            const services = booking.services.map(s => s.title).join(', ');
            message += `${index + 1}. ${booking.date} в ${booking.time}\n`;
            message += `   ${services}\n`;
            message += `   Мастер: ${booking.master_name}\n`;
            message += `   Адрес: ${booking.address}\n\n`;
        });
        return {
            success: true,
            message,
        };
    }
    catch (error) {
        logger.error("Ошибка получения записей клиента", error);
        return {
            success: false,
            error: "Не удалось найти записи. Попробуйте позже или обратитесь к администратору."
        };
    }
});
exports.get_client_bookings = get_client_bookings;
const cancel_booking = (context, params) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("cancel_booking");
    try {
        let userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        const fetchResult = yield yAdminApi.getClientRecords(params.client_phone);
        const bookings = fetchResult.data;
        if (Array.isArray(bookings) && bookings.length === 0 || (!Array.isArray(bookings) && bookings.records.length === 0)) {
            return {
                success: true,
                message: `У Вас пока нет записей`,
                bookings: []
            };
        }
        //@ts-ignore
        const formattedBookings = bookings.records.map((booking) => {
            var _a;
            return {
                yclients_id: booking.yclients_id,
                company_yclients_id: booking.company_yclients_id,
                address: (_a = booking.company) === null || _a === void 0 ? void 0 : _a.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum, s) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        });
        if (!userInput) {
            userInput = "";
        }
        let selectedCanselBookingId = yield (0, exports.selectBookingIdFromInput)(userInput.toString(), formattedBookings, context);
        const bookingToCancel = formattedBookings.find((booking) => booking.yclients_id === selectedCanselBookingId);
        if (!bookingToCancel) {
            return {
                success: false,
                error: "Не удалось найти выбранную запись"
            };
        }
        node_console_1.default.log(bookingToCancel);
        const canselResult = yield yAdminApi.deleteRecord(bookingToCancel.company_yclients_id, bookingToCancel.yclients_id);
        if (!canselResult.success) {
            return {
                success: false,
                error: canselResult.error || "Не удалось отменить запись. Обратитесь к администратору."
            };
        }
        return {
            success: true,
            message: "✅ Запись отменена успешно!"
        };
    }
    catch (error) {
        logger.error("Ошибка отмены записи", error);
        return {
            success: false,
            error: "Не удалось отменить запись. Обратитесь к администратору."
        };
    }
});
exports.cancel_booking = cancel_booking;
const get_reschedule_slots = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e, _f;
    const logger = LoggerFactory_1.LoggerFactory.create("get_reschedule_slots");
    try {
        const dateParser = DIContainer_1.DIContainer.get(AIDateParserService_1.AIDateParserService);
        const userService = new UserService_1.UserService();
        const existingUser = yield userService.findUser({
            id: parseFloat(context.userId),
            platform: context.platform
        });
        if (!(existingUser === null || existingUser === void 0 ? void 0 : existingUser.phoneNumber)) {
            return {
                success: false,
                message: "Сначала необходимо сохранить номер телефона клиента"
            };
        }
        const fetchResult = yield yAdminApi.getClientRecords(existingUser.phoneNumber);
        if (!fetchResult.success) {
            return {
                success: false,
                error: fetchResult.error
            };
        }
        const bookings = fetchResult.data;
        if (Array.isArray(bookings) && bookings.length === 0 || (!Array.isArray(bookings) && bookings.records.length === 0)) {
            return {
                success: false,
                error: "У Вас нет записей для переноса"
            };
        }
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        if (!userInput) {
            return {
                success: false,
                error: "Не указана запись для переноса"
            };
        }
        // @ts-ignore
        const formattedBookings = bookings.records.map((booking) => {
            var _a;
            return {
                yclients_id: booking.yclients_id,
                company_yclients_id: booking.company_yclients_id,
                address: (_a = booking.company) === null || _a === void 0 ? void 0 : _a.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum, s) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        });
        node_console_1.default.log(formattedBookings);
        const selectedBookingId = yield (0, exports.selectBookingIdFromInput)(userInput.toString(), formattedBookings, context);
        if (!selectedBookingId) {
            return {
                success: false,
                error: "Не удалось определить какую запись перенести"
            };
        }
        const bookingToReschedule = formattedBookings.find((booking) => booking.yclients_id === selectedBookingId);
        if (!bookingToReschedule) {
            return {
                success: false,
                error: "Запись для переноса не найдена"
            };
        }
        let bookingsForParsing = "";
        bookingsForParsing += `ID ${bookingToReschedule.yclients_id}`;
        bookingsForParsing += `TITLE ${bookingToReschedule.services.map((s) => s.title).join(', ')}`;
        bookingsForParsing += `TIME: ${bookingToReschedule.date} в ${bookingToReschedule.time}\nМастер: ${bookingToReschedule.master_name}\nФилиал: ${bookingToReschedule.branch_name}`;
        const lastBotMessage = getLastBotMessage(context);
        const conversationContext = {
            lastBotMessage: lastBotMessage,
            lastUserMessage: userInput.toString(),
            messageHistory: context.messages.slice(-15),
        };
        node_console_1.default.log("conversationContext", conversationContext);
        const parsedDateResult = yield dateParser.parseDateAndTime(userInput === null || userInput === void 0 ? void 0 : userInput.toString(), conversationContext, "", bookingsForParsing);
        node_console_1.default.log(parsedDateResult);
        if (!parsedDateResult.success || !parsedDateResult.date) {
            return {
                success: false,
                error: `Не удалось понять дату "${userInput.toString()}". ${parsedDateResult.error}`,
            };
        }
        const checkResult = yield yAdminApi.checkRescheduleAvailability((_b = formattedBookings.find((b) => b.yclients_id === selectedBookingId)) === null || _b === void 0 ? void 0 : _b.company_yclients_id, selectedBookingId.toString(), parsedDateResult.date.toString());
        if (!checkResult.success) {
            return {
                success: false,
                error: checkResult.error || "Не удалось проверить доступность времени"
            };
        }
        node_console_1.default.log((_c = checkResult.data) === null || _c === void 0 ? void 0 : _c.available_slots);
        let slots = [];
        let message = "";
        if (((_e = (_d = checkResult.data) === null || _d === void 0 ? void 0 : _d.available_slots) === null || _e === void 0 ? void 0 : _e.available_days.length) > 0) {
            if (!checkResult.data.available_slots.requested_date_available) {
                message += `На выбранную вами дату записи нет`;
            }
            message += "**Доступные слоты для переноса:**\n";
            for (const a_day of checkResult.data.available_slots.available_days) {
                message += `Дата ${a_day.date}`;
                node_console_1.default.log(a_day.time_periods);
                slots = a_day.time_periods;
                a_day.time_periods.forEach((slot) => {
                    message += `• ${slot}\n`;
                });
            }
        }
        const slotAvailabilityService = DIContainer_1.DIContainer.get(SlotAvailabilityService_1.SlotAvailabilityService);
        const result = yield slotAvailabilityService.checkSlotAvailability(userInput.toString(), slots, parsedDateResult.datetime);
        node_console_1.default.log(result);
        if (result.success) {
            if (result.isAvailable) {
                if (result.exactMatch) {
                    return {
                        success: true,
                        message: message,
                    };
                }
                else {
                    node_console_1.default.log(`⚠️ Точного времени нет, но есть альтернативы: ${(_f = result.alternativeSlots) === null || _f === void 0 ? void 0 : _f.join(', ')}`);
                    return {
                        success: false,
                        message: message,
                    };
                }
            }
            else {
                node_console_1.default.log(`❌ Запрашиваемое время недоступно`);
                return {
                    success: false,
                    message: message,
                };
            }
        }
        return {
            success: true,
            message: message,
        };
    }
    catch (error) {
        logger.error("Ошибка проверки переноса", error);
        return {
            success: false,
            error: "Не удалось проверить возможность переноса"
        };
    }
});
exports.get_reschedule_slots = get_reschedule_slots;
const reschedule_booking = (context) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const logger = LoggerFactory_1.LoggerFactory.create("reschedule_booking");
    try {
        const dateParser = DIContainer_1.DIContainer.get(AIDateParserService_1.AIDateParserService);
        const userService = new UserService_1.UserService();
        const existingUser = yield userService.findUser({
            id: parseFloat(context.userId),
            platform: context.platform
        });
        if (!(existingUser === null || existingUser === void 0 ? void 0 : existingUser.phoneNumber)) {
            return {
                success: false,
                message: "Сначала необходимо сохранить номер телефона клиента"
            };
        }
        const fetchResult = yield yAdminApi.getClientRecords(existingUser.phoneNumber);
        if (!fetchResult.success) {
            return {
                success: false,
                error: fetchResult.error
            };
        }
        const bookings = fetchResult.data;
        if (Array.isArray(bookings) && bookings.length === 0 || (!Array.isArray(bookings) && bookings.records.length === 0)) {
            return {
                success: false,
                error: "У Вас нет записей для переноса"
            };
        }
        const userInput = (_a = context === null || context === void 0 ? void 0 : context.currentHumanMessage) === null || _a === void 0 ? void 0 : _a.content;
        if (!userInput) {
            return {
                success: false,
                error: "Не указана запись для переноса"
            };
        }
        // @ts-ignore
        const formattedBookings = bookings.records.map((booking) => {
            var _a;
            return {
                yclients_id: booking.yclients_id,
                company_yclients_id: booking.company_yclients_id,
                address: (_a = booking.company) === null || _a === void 0 ? void 0 : _a.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum, s) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        });
        const selectedBookingId = yield (0, exports.selectBookingIdFromInput)(userInput.toString(), formattedBookings, context);
        if (!selectedBookingId) {
            return {
                success: false,
                error: "Не удалось определить какую запись перенести"
            };
        }
        const bookingToReschedule = formattedBookings.find((booking) => booking.yclients_id === selectedBookingId);
        if (!bookingToReschedule) {
            return {
                success: false,
                error: "Запись для переноса не найдена"
            };
        }
        let bookingsForParsing = "";
        bookingsForParsing += `ID ${bookingToReschedule.yclients_id}`;
        bookingsForParsing += `TITLE ${bookingToReschedule.services.map((s) => s.title).join(', ')}`;
        bookingsForParsing += `TIME: ${bookingToReschedule.date} в ${bookingToReschedule.time}\nМастер: ${bookingToReschedule.master_name}\nФилиал: ${bookingToReschedule.branch_name}`;
        const lastBotMessage = getLastBotMessage(context);
        const conversationContext = {
            lastBotMessage: lastBotMessage,
            lastUserMessage: userInput.toString(),
            messageHistory: context.messages.slice(-15),
        };
        node_console_1.default.log("conversationContext", conversationContext);
        const parsedDateResult = yield dateParser.parseDateAndTime(userInput === null || userInput === void 0 ? void 0 : userInput.toString(), conversationContext, "", bookingsForParsing);
        node_console_1.default.log(parsedDateResult);
        if (!parsedDateResult.success || !parsedDateResult.datetime) {
            return {
                success: false,
                error: `Не удалось понять дату "${userInput.toString()}". ${parsedDateResult.error}`,
            };
        }
        node_console_1.default.log({
            new_datetime: parsedDateResult.datetime,
            comment: ""
        });
        // const checkResult: any = await yAdminApi.checkRescheduleAvailability(
        //     formattedBookings.find((b: any) => b.yclients_id === selectedBookingId)?.company_yclients_id,
        //     selectedBookingId.toString(),
        //     parsedDateResult.datetime.toString()
        // );
        //
        // if (!checkResult.success) {
        //     return {
        //         success: false,
        //         error: checkResult.error || "Не удалось проверить доступность времени"
        //     };
        // }
        const rescheduleResult = yield yAdminApi.rescheduleRecord(bookingToReschedule.company_yclients_id, selectedBookingId.toString(), {
            new_datetime: parsedDateResult.datetime,
            comment: ""
        });
        if (!rescheduleResult.success) {
            return {
                success: false,
                error: rescheduleResult.error || "Не удалось перенести запись"
            };
        }
        return {
            success: true,
            message: `✅ Запись успешно перенесена!`
        };
    }
    catch (error) {
        logger.error("Ошибка переноса записи", error);
        return {
            success: false,
            error: "Не удалось перенести запись. Обратитесь к администратору."
        };
    }
});
exports.reschedule_booking = reschedule_booking;
const selectBookingIdFromInput = (userInput, bookings, context) => __awaiter(void 0, void 0, void 0, function* () {
    if (!userInput)
        return null;
    const selectionParser = DIContainer_1.DIContainer.get(SelectionParserService_1.SelectionParserService);
    const bookingsForParsing = bookings.map((booking) => ({
        id: booking.yclients_id,
        title: booking.services.map((s) => s.title).join(', '),
        description: `TIME: ${booking.date} в ${booking.time}\nМастер: ${booking.master_name}\nФилиал: ${booking.branch_name}`
    }));
    const lastBotMessage = getLastBotMessage(context);
    const conversationContext = {
        lastBotMessage: lastBotMessage,
        lastUserMessage: userInput.toString(),
        messageHistory: context.messages.slice(-12),
    };
    const parseResult = yield selectionParser.parseServiceSelection(userInput.toString(), bookingsForParsing, conversationContext);
    return parseResult.success && parseResult.selectedId
        ? parseResult.selectedId
        : null;
});
exports.selectBookingIdFromInput = selectBookingIdFromInput;
function formatScheduleForAI(data, requestedDate) {
    if (!data.success || !Array.isArray(data.data)) {
        return "❌ Расписание недоступно";
    }
    const days = data.data;
    if (days.length === 0) {
        return "❌ Нет доступных дней для записи";
    }
    let result = "";
    // Проверяем совпадение дат только если requestedDate передан
    if (requestedDate) {
        const firstAvailableDate = days[0].date;
        const isRequestedDateAvailable = firstAvailableDate === requestedDate;
        if (!isRequestedDateAvailable) {
            // Форматируем запрашиваемую дату
            const requestedDateFormatted = new Date(requestedDate).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                weekday: 'long'
            });
            // Форматируем ближайшую доступную дату
            const nearestDateFormatted = new Date(firstAvailableDate).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                weekday: 'long'
            });
            result += `⚠️ **На выбранную дату (${requestedDateFormatted}) записи нет**\n\n`;
            result += `✅ **Ближайшая доступная дата: ${nearestDateFormatted}**\n\n`;
        }
    }
    // Основной блок расписания (как был)
    result += "📅 **ДОСТУПНОЕ РАСПИСАНИЕ**\n\n";
    days.forEach((day, index) => {
        const { date, weekday_name, earliest_slot, latest_slot, time_periods } = day;
        const formattedDate = new Date(date).toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long',
            weekday: 'long'
        });
        if (index === 0) {
            // Первый день — все доступные слоты
            result += `🔹 **${formattedDate}**\n`;
            result += `Доступные слоты:\n`;
            time_periods.forEach((time) => {
                result += `• ${time}\n`;
            });
        }
        else if (index === 1 || index === 2) {
            // 2 и 3 день — только раннее и позднее время
            result += `🔸 **${formattedDate}**\n`;
            result += `• Есть окошки после ${earliest_slot} и до ${latest_slot}\n`;
        }
        else {
            // Остальные — только дата
            result += `▫️ **${formattedDate}**\n`;
        }
        result += `\n`;
    });
    return result.trim();
}
function getLastBotMessage(context) {
    var _a;
    let lastBotMessage = "";
    node_console_1.default.log("getLastBotMessage", context.messages.length, context);
    for (let i = context.messages.length - 1; i >= 0; i--) {
        const it = context.messages[i];
        node_console_1.default.log(it, it.getType());
        if (it.getType() === "ai" && it.content) {
            lastBotMessage = ((_a = it.content) === null || _a === void 0 ? void 0 : _a.toString()) || "";
            break;
        }
    }
    return lastBotMessage;
}
function normalizePhoneNumber(phone) {
    const digitsOnly = phone.replace(/\D/g, '');
    if (digitsOnly.length === 11 && digitsOnly.startsWith('8')) {
        return '+7' + digitsOnly.substring(1);
    }
    else if (digitsOnly.length === 11 && digitsOnly.startsWith('7')) {
        return '+' + digitsOnly;
    }
    else if (digitsOnly.length === 10) {
        return '+7' + digitsOnly;
    }
    return phone;
}
function formatDateForUser(date) {
    const options = {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
    };
    return date.toLocaleDateString('ru-RU', options);
}
