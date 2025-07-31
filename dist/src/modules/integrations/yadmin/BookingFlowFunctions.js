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
exports.get_available_times = exports.get_near_staff_slots = exports.select_staff = exports.get_staff = exports.select_service = exports.get_services = exports.select_category = exports.get_categories = exports.select_branch = exports.get_branches = exports.save_phone = exports.save_name = exports.connect_operator = void 0;
exports.initializeCascadingServices = initializeCascadingServices;
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
const UserService_1 = require("../../../modules/db/services/user/UserService");
const DIContainer_1 = require("../../../modules/di/DIContainer");
const BookingContextService_1 = require("../../../modules/db/services/booking/BookingContextService");
const SelectionParserService_1 = require("../../../modules/integrations/SelectionParserService");
const YadminApiClientFactory_1 = require("../../../modules/integrations/yadmin/YadminApiClientFactory");
const EnvConfigManager_1 = require("../../../modules/config/EnvConfigManager");
const AIDateParserService_1 = require("../../../modules/integrations/y2clients/AIDateParserService");
const YadminApiClient_1 = __importDefault(require("../../../modules/integrations/yadmin/YadminApiClient"));
const node_console_1 = __importDefault(require("node:console"));
const envConfigManager = new EnvConfigManager_1.EnvConfigManager();
const yAdminApi = YadminApiClientFactory_1.YadminApiClientFactory.create(envConfigManager.getYAdminApiConfig());
function initializeCascadingServices(contextService, yadminAPI, selectionParser, aIDateParserService) {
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
        const parsedDateResult = yield dateParser.parseDate(userInput === null || userInput === void 0 ? void 0 : userInput.toString());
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
        const targetDate = parsedDate.toISOString().split('T')[0];
        const staffForService = yield yAdminApi.getStaffServicesSlots(bookingContext.branchId, bookingContext.staffId, bookingContext.serviceId, targetDate, 1);
        if (!staffForService.data) {
            return {
                success: false,
                needClarification: true,
                error: "Нет доступных дней работы"
            };
        }
        const scheduleText = formatScheduleForAI(staffForService.data, targetDate);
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
    for (let i = context.messages.length - 1; i >= 0; i--) {
        const it = context.messages[i];
        if (it.getType() === "ai") {
            lastBotMessage = ((_a = it.content) === null || _a === void 0 ? void 0 : _a.toString()) || "";
            break;
        }
    }
    return lastBotMessage;
}
