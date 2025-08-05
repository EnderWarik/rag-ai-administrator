import {EnhancedState} from "@/modules/lang-graph/GraphController";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {UserService} from "@/modules/db/services/user/UserService";
import {DIContainer} from "@/modules/di/DIContainer";
import {BookingContextService} from "@/modules/db/services/booking/BookingContextService";
import {ConversationContext, SelectionParserService} from "@/modules/integrations/SelectionParserService";
import {YadminApiClientFactory} from "@/modules/integrations/yadmin/YadminApiClientFactory";
import {EnvConfigManager} from "@/modules/config/EnvConfigManager";
import {ICompany, IServiceCategory, IServiceStaff} from "@/modules/integrations/yadmin/interfaces";
import YadminApiClient from "@/modules/integrations/yadmin/YadminApiClient";
import console from "node:console";
import {AIDateParserService} from "@/modules/integrations/yadmin/AIDateParserService";
import {SlotAvailabilityService} from "@/modules/integrations/yadmin/SlotAvailabilityService";



const envConfigManager = new EnvConfigManager();
const yAdminApi = YadminApiClientFactory.create(envConfigManager.getYAdminApiConfig())


export function initializeCascadingServices(
    contextService: BookingContextService,
    yadminAPI: YadminApiClient,
    selectionParser: SelectionParserService,
    aIDateParserService: AIDateParserService,
    slotAvailabilityService: SlotAvailabilityService
) {
    DIContainer.register(SlotAvailabilityService, slotAvailabilityService);
    DIContainer.register(SelectionParserService, selectionParser);
    DIContainer.register(BookingContextService, contextService);
    DIContainer.register(YadminApiClient, yadminAPI);
    DIContainer.register(AIDateParserService, aIDateParserService);
}

export const connect_operator = async (context: EnhancedState, params: {
    reason: string;
    urgency?: 'low' | 'medium' | 'high';
    client_phone?: string;
}) =>
{
    const logger = LoggerFactory.create("connect_operator");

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
        } else {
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

    } catch (error) {
        logger.error("Ошибка соединения с оператором", error as Error);
        return {
            success: false,
            error: "Не удалось передать запрос управляющей. Попробуйте позвонить напрямую: +7 (999) 123-45-67"
        };
    }
};

export const save_name = async (state: EnhancedState, params: { name: string }) => {
    console.log("Имя пользователя", params.name);

    const userService = new UserService();

    try {
        const existingUser = await userService.findUser({
            id: parseFloat(state.userId),
            platform: state.platform
        });

        if (existingUser) {
            const updatedUser = await userService.updateUser(existingUser.id, {
                firstName: params.name
            });

            return;
        } else {
            throw new Error(`Пользователя с ${state.userId} на ${state.platform} не существует`)
        }
    } catch (error) {
        console.error("Ошибка при сохранении имени пользователя:", error);
        throw error;
    }
};

export const save_phone = async (state: EnhancedState, params: { phone: string }) => {
    console.log("Номер пользователя", params.phone);

    const userService = new UserService();

    try {
        const existingUser = await userService.findUser({
            id: parseFloat(state.userId),
            platform: state.platform
        });

        const phoneRegex = /^\+7\d{10}$/;

        if(!phoneRegex.test(params.phone)) {
            return {
                success: false,
                message: "Телефон должен быть в формате +7##########"
            }
        }

        if (existingUser) {
            const updatedUser = await userService.updateUser(existingUser.id, {
                phoneNumber: params.phone
            });

            return;
        } else {
            throw new Error(`Пользователя с ${state.userId} на ${state.platform} не существует`)
        }
    } catch (error) {
        console.error("Ошибка при сохранении номера телефона пользователя:", error);
        throw error;
    }
};


export const get_branches = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("get_branch");

    try {

        const branches = await yAdminApi.getCompanies()
        if(!branches.data) {
            return {
                success: false,
                needClarification: true,
                error: "Не удалось получить список филиалов",
                available_branches: branches
            };
        }

        let result = "**ДОСТУПНЫЕ ФИЛИАЛЫ**\n"
        for(const [index, branch] of branches.data.entries()) {
            result += `Филиал ID ${branch.yclients_id}\n`
            result += `- Адресс: ${branch.city} ${branch.address}\n`
            result += `- Режим работы: ${branch.schedule}\n\n`
        }

        return {
            success: true,
            message: `Доступные филиалы филиал: ${result}`,
            next_step: "select_branch"
        };

    } catch (error) {
        logger.error("Ошибка выбора филиала", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
}
export const select_branch = async (context: EnhancedState, params: {
    branch_id: number;
}) => {
    const logger = LoggerFactory.create("select_branch");

    try {

        const branches = await yAdminApi.getCompanies()
        if(!branches.data) {
            return {
                success: false,
                needClarification: true,
                error: "Не удалось получить список филиалов",
                available_branches: branches
            };
        }

        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const userInput = context?.currentHumanMessage?.content;
        let selectedBranchId: number | null = null;

        if (userInput) {

            let lastBotMessage = getLastBotMessage(context);

            const conversationContext: ConversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10)

            };

            const selectionOptions = branches.data.map(b=> ({id: parseFloat(b.yclients_id), title: b.title, description: "" + b.city + b.address}))

            let parseResult= await selectionParser.parseBranchSelection(userInput.toString(), selectionOptions, conversationContext);

            if (!parseResult.success || !parseResult.selectedId) {
                selectedBranchId = params.branch_id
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

        console.log(selectedBranchId)

       const branch = branches.data.find(b => b.yclients_id.toString() === selectedBranchId?.toString())
        if (!branch) {
            return {
                success: false,
                error: "Филиал не найден."
            };
        }

        const savedContext = await contextService.updateContext(context.userId, {
            branchId: selectedBranchId,
            categoryId: undefined,
            serviceId: [],
            staffId: undefined,
            selectedDate: undefined,
            selectedTime: undefined,
            stage: 'selecting_category'
        });
        console.log("Контекст обновлен", savedContext)

        return {
            success: true,
            message: `Выбран филиал: ${branch.yclients_id}\n📍 ${branch.address}\n\n `,
            next_step: "get_categories"
        };

    } catch (error) {
        logger.error("Ошибка выбора филиала", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
}

export const get_categories = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("get_categories");

    try {

        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const bookingContext = await contextService.getContext(context.userId);
        console.log("bookingContext", bookingContext)
        if (!bookingContext?.branchId) {
            return {
                success: false,
                error: "Сначала выберите филиал."
            };
        }

        const categories = await yAdminApi.getServiceCategories(bookingContext.branchId)

        if (!categories.data?.length) {
            return {
                success: false,
                error: "В этом филиале нет доступных категорий услуг."
            };
        }

        const categoriesString = categories.data
            .map((c: IServiceCategory) => `• ID:${c.yclients_id} TITLE:${c.booking_title || c.title}`)
            .join('\n');

        return {
            success: true,
            message: `Доступные категории услуг:\n${categoriesString} `,
            next_step: "select_category"
        };

    } catch (error) {
        logger.error("Ошибка выбора филиала", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
}

export const select_category = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("select_category");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const bookingContext = await contextService.getContext(context.userId);
        console.log("bookingContext", bookingContext)
        if (!bookingContext?.branchId) {
            return {
                success: false,
                error: "Сначала выберите филиал."
            };
        }


        const userInput = context?.currentHumanMessage?.content;
        let selectedCategoryId: number | null = null;

        if (userInput) {
            const availableCategories = await yAdminApi.getServiceCategories(bookingContext.branchId)
            const categoriesForParsing = availableCategories?.data?.map(cat => ({
                id: cat.yclients_id,
                title: cat.booking_title || cat.title,
            }));

            if(!categoriesForParsing) {
                return {
                    success: false,
                    error: "Не удалось подготовить список услуг"
                };
            }
            let lastBotMessage = getLastBotMessage(context);

            const userService = new UserService();

            const existingUser = await userService.findUser({
                id: parseFloat(bookingContext.userId),
                platform: context.platform
            });

            const conversationContext: ConversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10),
                userName: existingUser?.firstName
            };

            let parseResult = await selectionParser.parseCategorySelection(userInput.toString(), categoriesForParsing, conversationContext);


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


        const savedContext = await contextService.updateContext(context.userId, {
            categoryId: selectedCategoryId,
            serviceId: [],
            staffId: undefined,
            selectedDate: undefined,
            selectedTime: undefined,
            stage: 'selecting_service'
        });

        console.log("КОнтекст обновлен", savedContext)



        return {
            success: true,
            message: `Выбрана категория: ${selectedCategoryId}`,
            next_step: "get_services"
        };

    } catch (error) {
        logger.error("Ошибка выбора категории", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать категорию."
        };
    }
}


export const get_services = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("get_services");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const bookingContext = await contextService.getContext(context.userId);
        console.log("bookingContext", bookingContext)
        if (!bookingContext?.categoryId || !bookingContext?.branchId) {
            return {
                success: false,
                error: "Сначала выберите категорию и филиал."
            };
        }

        const services = await yAdminApi.getServices(bookingContext.branchId, bookingContext.categoryId)

        if (!services.data?.length) {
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
            .map((c: { id: any; title: any; }) => `• ID: ${c.id} TITLE: ${c.title}`)
            .join('\n');

        return {
            success: true,
            message: `Доступные услуги: НАПИШИ КЛИЕНТУ ВСЕ ДОСТУПНЫЕ УСЛУГИ \n${formattedServicesString} `,
            next_step: "select_category"
        };

    } catch (error) {
        logger.error("Ошибка выбора филиала", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать филиал."
        };
    }
}


export const select_service = async (context: EnhancedState, params: {
    service_id: number;
}) => {
    const logger = LoggerFactory.create("select_service");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const bookingContext = await contextService.getContext(context.userId);
        console.log("bookingContext", bookingContext)
        if (!bookingContext?.branchId || !bookingContext?.categoryId) {
            return {
                success: false,
                error: "Сначала выберите филиал и категорию."
            };
        }

        const userInput = context?.currentHumanMessage?.content;
        let selectedServiceId: number | null = null;


        const availableServices =  await yAdminApi.getServices(
            bookingContext.branchId,
            bookingContext.categoryId
        );

        if(availableServices.data.length <= 0) {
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
                }
            });

            const lastBotMessage = getLastBotMessage(context);

            const conversationContext: ConversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10),
            };

            let parseResult =  await selectionParser.parseServiceSelection(userInput.toString(), servicesForParsing, conversationContext);


            if (!parseResult.success || !parseResult.selectedId) {
                return {
                    success: false,
                    needClarification: true,
                    error: parseResult.explanation
                };
            }
            else  {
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

        const service = availableServices.data.find(s =>
        {
            return s.yclients_id.toString() === selectedServiceId?.toString()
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

        const savedContext = await contextService.addServiceToContext(context.userId, selectedServiceId, "selecting_service");

        console.log("конекст обновлен", savedContext);
        const priceRange = !!service.price_min ? `${service.price_min}-${service.price_max}₽` : `до ${service.price_max}₽`;


        return {
            success: true,
            message: `Добавлена услуга: ${service.title}\n💰 Цена: ${priceRange}\n⏰ Длительность: ${service.duration ?service.duration/60 : ""} мин\n\n`,
            next_step: "select_service"
        };

    } catch (error) {
        logger.error("Ошибка выбора услуги", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать услугу."
        };
    }
}

export const get_staff = async (context: EnhancedState, params: {
    service_id: Array<number>;
}) => {
    const logger = LoggerFactory.create("get_staff");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const bookingContext = await contextService.getContext(context.userId);
        console.log("bookingContext", bookingContext)
        if (!bookingContext?.serviceId || !bookingContext?.categoryId || !bookingContext?.branchId ) {
            return {
                success: false,
                error: "Сначала выберите услугу и категорию и филиал."
            };
        }

        const staffs =  await yAdminApi.getStaffByServices(bookingContext.branchId,bookingContext.serviceId);

        if(staffs.data.length <= 0) {
            return {
                success: false,
                error: "Не удалось подготовить список мастеров"
            };
        }

        const formattedStaff = staffs.data.map((s: IServiceStaff) =>
            ({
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
            })
        )

        const output = formattedStaff.map(staff => {
            const servicesText = staff.services.map(service =>
                `    • ${service.title} (ID: ${service.id}, длит: ${service.duration ? service.duration / 60 : ""} мин, цена: ${service.price_min ?? '—'}–${service.price_max ?? '—'})`
            ).join('\n');

            return `👤 ${staff.name} (${staff.specialization}, рейтинг: ${staff.rating})
                  ID: ${staff.id}
                  Услуги:\n${servicesText}`;
        }).join('\n\n');


        const savedContext = await contextService.updateContext(context.userId,
            {
                stage: "selecting_staff"
            });

        console.log("конекст обновлен", savedContext);


        return {
            success: true,
            message: `Получен список мастеров ${output}`,
            next_step: "select_service"
        };

    } catch (error) {
        logger.error("Ошибка выбора услуги", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать услугу."
        };
    }
}

export const select_staff = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("select_staff");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const bookingContext = await contextService.getContext(context.userId);
        console.log("bookingContext", bookingContext)
        if (!bookingContext?.serviceId || !bookingContext?.branchId) {
            return {
                success: false,
                error: "Сначала выберите услугу, филиал и сотрудника."
            };
        }

        const userInput = context?.currentHumanMessage?.content;
        let selectedStaffId: number | null = null;
        const availableStaff = await yAdminApi.getStaffByServices(bookingContext.branchId,bookingContext.serviceId);

        if(availableStaff.data.length <= 0) {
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

            const conversationContext: ConversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10), // Последние 6 сообщений

            };
            let parseResult = await selectionParser.parseStaffSelection(userInput.toString(), staffForParsing, conversationContext);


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


        const staff = availableStaff.data.find(s =>
        {
            return s.yclients_id.toString() === selectedStaffId?.toString()
        });
        if (!staff) {
            return {
                success: false,
                error: "Сотрудник не найден."
            };
        }
        await contextService.updateContext(context.userId, {
            staffId: selectedStaffId,
            stage: 'selecting_date'
        });

        return {
            success: true,
            message: `Выбран мастер: ${selectedStaffId}\n`,
            next_step: "get_near_staff_slots"
        };

    } catch (error) {
        logger.error("Ошибка выбора мастера", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать мастера."
        };
    }
}

export const get_near_staff_slots = async (context: EnhancedState, params: {
    staff_id: number;
}) => {
    const logger = LoggerFactory.create("get_near_staff_slots");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);

        const bookingContext = await contextService.getContext(context.userId);
        console.log("bookingContext", bookingContext)
        if (!bookingContext?.serviceId || !bookingContext?.branchId || !bookingContext?.staffId) {
            return {
                success: false,
                error: "Сначала выберите услугу фидиал и сотрудника"
            };
        }


        const staffForService = await yAdminApi.getStaffServicesSlots(bookingContext.branchId, bookingContext.staffId, bookingContext.serviceId)
        if(!staffForService.data) {
            return {
                success: false,
                needClarification: true,
                error: "Нет доступных дней работы"
            };
        }


        const formatted = formatScheduleForAI(staffForService)

        await contextService.updateContext(context.userId, {
            stage: 'selecting_date'
        });

        return {
            success: true,
            message: formatted,
            next_step: "select_available_dates"
        };

    } catch (error) {
        logger.error("Ошибка выбора мастера", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать мастера."
        };
    }
}


export const get_available_times = async (context: EnhancedState) =>
{
    const logger = LoggerFactory.create("get_available_times_with_ai");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);

        const bookingContext = await contextService.getContext(context.userId);
        if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId || !bookingContext.staffId) {
            return {
                success: false,
                error: "Не хватает данных для поиска времени."
            };
        }

        const userInput = context?.currentHumanMessage?.content;

        if(!userInput) {
            return {
                success: false,
                error: "Нет сообщения от пользователя"
            };
        }

        const lastBotMessage = getLastBotMessage(context);

        const conversationContext: ConversationContext = {
            lastBotMessage: lastBotMessage,
            lastUserMessage: userInput.toString(),
            messageHistory: context.messages.slice(-10),
        };

        console.log("conversationContext",conversationContext)
        const parsedDateResult = await dateParser.parseDateAndTime(userInput?.toString(), conversationContext);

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


        const staffForService = await yAdminApi.getStaffServicesSlots(
            bookingContext.branchId,
            bookingContext.staffId,
            bookingContext.serviceId,
            targetDate,
            1
        );

        if(!staffForService.data) {
            return {
                success: false,
                needClarification: true,
                error: "Нет доступных дней работы"
            };
        }

        const scheduleText = formatScheduleForAI(staffForService, targetDate);

        await contextService.updateContext(context.userId, {
            selectedDate: parsedDate,
            stage: 'selecting_time'
        });

        return {
            success: true,
            message: `Выберите подходящее время: ${scheduleText}`,
            next_step: "selecting_time"
        };

    } catch (error) {
        logger.error("Ошибка поиска времени с ИИ-парсингом", error as Error);
        return {
            success: false,
            error: "Не удалось найти доступное время. Попробуйте позже."
        };
    }
}


export const select_time = async (context: EnhancedState) =>
{
    const logger = LoggerFactory.create("select_time");

    try {

        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);

        // Получаем контекст записи
        const bookingContext = await contextService.getContext(context.userId);
        if (!bookingContext || !bookingContext.selectedDate || bookingContext.stage !== 'selecting_time') {
            return {
                success: false,
                error: "Сначала выберите дату и получите доступное время."
            };
        }
        console.log("контекст,", bookingContext)

        const userInput = context?.currentHumanMessage?.content;

        if (userInput) {
            const targetDate = bookingContext.selectedDate.toString();
            const availableSlots = await yAdminApi.getStaffServicesSlots(
                bookingContext.branchId!,
                bookingContext.staffId!,
                bookingContext.serviceId!,
                targetDate,
                1
            );

            const scheduleText = formatScheduleForAI(availableSlots, targetDate);

            if(!availableSlots.data) {
                return {
                    success: false,
                    needClarification: true,
                    error: "Нет доступных дней работы"
                };
            }

            const lastBotMessage = getLastBotMessage(context);

            const conversationContext: ConversationContext = {
                lastBotMessage: lastBotMessage,
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-10),
            };

            console.log("conversationContext",conversationContext)
            let parseResult =  await dateParser.parseDateAndTime(userInput.toString(), conversationContext, scheduleText);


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

            await contextService.updateContext(context.userId, {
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
    } catch (error) {
        logger.error("Ошибка поиска времени с ИИ-парсингом", error as Error);
        return {
            success: false,
            error: "Не удалось найти доступное время. Попробуйте позже."
        };
    }


}


export const book_appointment = async (context: EnhancedState, params: {
    client_name: string;
    client_phone: string;
    comment?: string;
}) =>
{
    const logger = LoggerFactory.create("book_appointment");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const bookingContext = await contextService.getContext(context.userId);

        console.log(bookingContext)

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


        const userService = new UserService();

        const user = await userService.findUser({
            id: parseFloat(context.userId),
            platform: context.platform
        });

        let phoneNumber = params.client_phone
        let name = params.client_name

        if(user) {
            if(user.firstName) name = user.firstName;

            const phoneRegex = /^\+7\d{10}$/;
            if (user.phoneNumber) {
                if(!phoneRegex.test(user.phoneNumber)) {
                    const updatedUser = await userService.updateUser(user.id, {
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

        const result = await yAdminApi.bookRecord(bookingContext.branchId, bookingData)

        console.log("result", result)
        if (!result.success || Array.isArray(result.data)) {
            return {
                success: false,
                error: result.error || "Не удалось создать запись"
            };
        }


        await contextService.clearContext(context.userId);

        logger.info("Запись успешно создана", {
            booking_id: result.data?.record_id,
            client_phone: params.client_phone,
            datetime: datetime
        });


        let messageText = ""
        messageText += "🎉 Запись создана успешно!\n"
        messageText += `📋 Номер записи: ${result.data.record_id}`
        messageText += `📅 Дата и время: ${formatDateForUser(selectedDate)} в ${selectedTime}`
        messageText += `🏢 Филиал: ${result.data.branch.name}`
        messageText += `📍 Адрес: ${result.data.branch.address}`
        messageText += ` ‍💼 Мастер: ${result.data.staff.name}`

        for(const service of result.data.services) {
            messageText += `  💼 Услуга: ${service.title}`

        }
        messageText += `💰 Стоимость: ${ result.data.total_price} рублей`
        messageText += `⏱️ Время: ${ result.data.total_duration/60} минут`
        messageText += `👤 Клиент: ${params.client_name}`
        messageText += `📞 Телефон: ${params.client_phone}`
        messageText += `Ждем вас! 😊`

        return {
            success: true,
            message: messageText,
        };

    } catch (error) {
        logger.error("Ошибка создания записи", error as Error);
        return {
            success: false,
            error: "Не удалось создать запись. Попробуйте позже или обратитесь к администратору."
        };
    }
}


export const get_client_bookings = async (context: EnhancedState, params: {
    client_phone: string;
}) =>
{
    const logger = LoggerFactory.create("get_client_bookings");

    try {
        const fetchResult = await yAdminApi.getClientRecords(params.client_phone);

        if (!fetchResult.success) {
            return {
                success: false,
                error: fetchResult.error
            };
        }

        const bookings = fetchResult.data;

        if (Array.isArray(bookings) && bookings.length === 0 || ( !Array.isArray(bookings) && bookings.records.length === 0) ){
            return {
                success: true,
                message: `У Вас пока нет записей`,
                bookings: []
            };
        }

        //@ts-ignore
        const formattedBookings = bookings.records.map((booking: any) => {
            return {
                address: booking.company?.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service: { id: any; title: any; cost: any; }) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum: any, s: { cost: any; }) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        })

        let message = `Вот Ваши записи:\n\n`;

        formattedBookings.forEach((booking: { services: any[]; date: any; time: any; master_name: any; address: any; }, index: number) => {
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

    } catch (error) {
        logger.error("Ошибка получения записей клиента", error as Error);
        return {
            success: false,
            error: "Не удалось найти записи. Попробуйте позже или обратитесь к администратору."
        };
    }
};


export const cancel_booking = async (context: EnhancedState, params: {
    client_phone: string;
}) =>
{
    const logger = LoggerFactory.create("cancel_booking");

    try {
        let userInput = context?.currentHumanMessage?.content;

        const fetchResult = await yAdminApi.getClientRecords(params.client_phone);


        const bookings = fetchResult.data;

        if (Array.isArray(bookings) && bookings.length === 0 || ( !Array.isArray(bookings) && bookings.records.length === 0) ){
            return {
                success: true,
                message: `У Вас пока нет записей`,
                bookings: []
            };
        }


        //@ts-ignore
        const formattedBookings = bookings.records.map((booking: any) => {
            return {
                yclients_id: booking.yclients_id,
                company_yclients_id: booking.company_yclients_id,
                address: booking.company?.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service: { id: any; title: any; cost: any; }) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum: any, s: { cost: any; }) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        })
        if (!userInput) {
            userInput = ""
        }


        let selectedCanselBookingId: number | null = await selectBookingIdFromInput(
            userInput.toString(),
            formattedBookings,
            context
        );

        const bookingToCancel = formattedBookings.find(
            (booking: { yclients_id: number | null; }) => booking.yclients_id === selectedCanselBookingId
        );


        if(!bookingToCancel) {
            return {
                success: false,
                error: "Не удалось найти выбранную запись"
            };
        }
        console.log(bookingToCancel)
        const canselResult = await yAdminApi.deleteRecord(bookingToCancel.company_yclients_id, bookingToCancel.yclients_id)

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

    } catch (error) {
        logger.error("Ошибка отмены записи", error as Error);
        return {
            success: false,
            error: "Не удалось отменить запись. Обратитесь к администратору."
        };
    }
};

export const get_reschedule_slots = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("get_reschedule_slots");

    try {
        const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);


        const userService = new UserService();

        const existingUser = await userService.findUser({
            id: parseFloat(context.userId),
            platform: context.platform
        });

        if(!existingUser?.phoneNumber) {
            return {
                success: false,
                message: "Сначала необходимо сохранить номер телефона клиента"
            }
        }

        const fetchResult = await yAdminApi.getClientRecords(existingUser.phoneNumber);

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

        const userInput = context?.currentHumanMessage?.content;
        if (!userInput) {
            return {
                success: false,
                error: "Не указана запись для переноса"
            };
        }

        // @ts-ignore
        const formattedBookings = bookings.records.map((booking: any) => {
            return {
                yclients_id: booking.yclients_id,
                company_yclients_id: booking.company_yclients_id,
                address: booking.company?.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service: { id: any; title: any; cost: any; }) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum: any, s: { cost: any; }) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        })

        console.log(formattedBookings)

        const selectedBookingId = await selectBookingIdFromInput(
            userInput.toString(),
            formattedBookings,
            context
        );

        if (!selectedBookingId) {
            return {
                success: false,
                error: "Не удалось определить какую запись перенести"
            };
        }

        const bookingToReschedule = formattedBookings.find(
            (booking: any) => booking.yclients_id === selectedBookingId
        );

        if (!bookingToReschedule) {
            return {
                success: false,
                error: "Запись для переноса не найдена"
            };
        }


        let bookingsForParsing = ""
        bookingsForParsing += `ID ${bookingToReschedule.yclients_id}`
        bookingsForParsing += `TITLE ${bookingToReschedule.services.map((s: { title: any; }) => s.title).join(', ')}`
        bookingsForParsing += `TIME: ${bookingToReschedule.date} в ${bookingToReschedule.time}\nМастер: ${bookingToReschedule.master_name}\nФилиал: ${bookingToReschedule.branch_name}`

        const lastBotMessage = getLastBotMessage(context);

        const conversationContext: ConversationContext = {
            lastBotMessage: lastBotMessage,
            lastUserMessage: userInput.toString(),
            messageHistory: context.messages.slice(-15),
        };


        console.log("conversationContext",conversationContext)
        const parsedDateResult = await dateParser.parseDateAndTime(userInput?.toString(), conversationContext,"", bookingsForParsing);

        console.log(parsedDateResult)
        if (!parsedDateResult.success || !parsedDateResult.date) {
            return {
                success: false,
                error: `Не удалось понять дату "${userInput.toString()}". ${parsedDateResult.error}`,
            };
        }

        const checkResult: any = await yAdminApi.checkRescheduleAvailability(
            formattedBookings.find((b: any) => b.yclients_id === selectedBookingId)?.company_yclients_id,
            selectedBookingId.toString(),
            parsedDateResult.date.toString()
        );

        if (!checkResult.success) {
            return {
                success: false,
                error: checkResult.error || "Не удалось проверить доступность времени"
            };
        }


        console.log(checkResult.data?.available_slots)

        let slots = []
        let message = ""

        if (checkResult.data?.available_slots?.available_days.length > 0) {
            if(!checkResult.data.available_slots.requested_date_available) {
                message += `На выбранную вами дату записи нет`;
            }
            message += "**Доступные слоты для переноса:**\n";

            for(const a_day of checkResult.data.available_slots.available_days) {
                message += `Дата ${a_day.date}`
                console.log( a_day.time_periods)
                slots = a_day.time_periods
                a_day.time_periods.forEach((slot: any) => {
                    message += `• ${slot}\n`;
                });
            }


        }

        const slotAvailabilityService = DIContainer.get<SlotAvailabilityService>(SlotAvailabilityService);

        const result = await slotAvailabilityService.checkSlotAvailability(
            userInput.toString(),
            slots,
            parsedDateResult.datetime
        );

        console.log(result)
        if (result.success) {
            if (result.isAvailable) {
                if (result.exactMatch) {
                    return {
                        success: true,
                        message: message,
                    };
                } else {
                    console.log(`⚠️ Точного времени нет, но есть альтернативы: ${result.alternativeSlots?.join(', ')}`);

                    return {
                        success: false,
                        message: message,
                    };
                }
            } else {
                console.log(`❌ Запрашиваемое время недоступно`);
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

    } catch (error) {
        logger.error("Ошибка проверки переноса", error as Error);
        return {
            success: false,
            error: "Не удалось проверить возможность переноса"
        };
    }
};

export const reschedule_booking = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("reschedule_booking");

    try {
        const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);

        const userService = new UserService();

        const existingUser = await userService.findUser({
            id: parseFloat(context.userId),
            platform: context.platform
        });

        if(!existingUser?.phoneNumber) {
            return {
                success: false,
                message: "Сначала необходимо сохранить номер телефона клиента"
            }
        }

        const fetchResult = await yAdminApi.getClientRecords(existingUser.phoneNumber);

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

        const userInput = context?.currentHumanMessage?.content;
        if (!userInput) {
            return {
                success: false,
                error: "Не указана запись для переноса"
            };
        }

        // @ts-ignore
        const formattedBookings = bookings.records.map((booking: any) => {
            return {
                yclients_id: booking.yclients_id,
                company_yclients_id: booking.company_yclients_id,
                address: booking.company?.address,
                date: booking.date,
                time: booking.datetime,
                master_name: booking.staff.name,
                services: booking.services.map((service: { id: any; title: any; cost: any; }) => ({
                    title: service.title,
                    cost: service.cost
                })),
                total_cost: booking.services.reduce((sum: any, s: { cost: any; }) => sum + s.cost, 0),
                duration: Math.floor(booking.seance_length / 60),
            };
        })


        const selectedBookingId = await selectBookingIdFromInput(
            userInput.toString(),
            formattedBookings,
            context
        );

        if (!selectedBookingId) {
            return {
                success: false,
                error: "Не удалось определить какую запись перенести"
            };
        }

        const bookingToReschedule = formattedBookings.find(
            (booking: any) => booking.yclients_id === selectedBookingId
        );

        if (!bookingToReschedule) {
            return {
                success: false,
                error: "Запись для переноса не найдена"
            };
        }


        let bookingsForParsing = ""
        bookingsForParsing += `ID ${bookingToReschedule.yclients_id}`
        bookingsForParsing += `TITLE ${bookingToReschedule.services.map((s: { title: any; }) => s.title).join(', ')}`
        bookingsForParsing += `TIME: ${bookingToReschedule.date} в ${bookingToReschedule.time}\nМастер: ${bookingToReschedule.master_name}\nФилиал: ${bookingToReschedule.branch_name}`


        const lastBotMessage = getLastBotMessage(context);

        const conversationContext: ConversationContext = {
            lastBotMessage: lastBotMessage,
            lastUserMessage: userInput.toString(),
            messageHistory: context.messages.slice(-15),
        };

        console.log("conversationContext",conversationContext)
        const parsedDateResult = await dateParser.parseDateAndTime(userInput?.toString(), conversationContext, "", bookingsForParsing);

        console.log(parsedDateResult)
        if (!parsedDateResult.success || !parsedDateResult.datetime ) {
            return {
                success: false,
                error: `Не удалось понять дату "${userInput.toString()}". ${parsedDateResult.error}`,
            };
        }




        console.log({
            new_datetime: parsedDateResult.datetime ,
            comment: ""
        })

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

        const rescheduleResult = await yAdminApi.rescheduleRecord(
            bookingToReschedule.company_yclients_id,
            selectedBookingId.toString(),
            {
                new_datetime: parsedDateResult.datetime ,
                comment: ""
            }
        );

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

    } catch (error) {
        logger.error("Ошибка переноса записи", error as Error);
        return {
            success: false,
            error: "Не удалось перенести запись. Обратитесь к администратору."
        };
    }
};


export const selectBookingIdFromInput = async (
    userInput: string | null,
    bookings: any[],
    context: EnhancedState
): Promise<number | null> =>
{
    if (!userInput) return null;

    const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

    const bookingsForParsing = bookings.map((booking) => ({
        id: booking.yclients_id,
        title: booking.services.map((s: { title: any; }) => s.title).join(', '),
        description: `TIME: ${booking.date} в ${booking.time}\nМастер: ${booking.master_name}\nФилиал: ${booking.branch_name}`
    }));


    const lastBotMessage = getLastBotMessage(context);

    const conversationContext: ConversationContext = {
        lastBotMessage: lastBotMessage,
        lastUserMessage: userInput.toString(),
        messageHistory: context.messages.slice(-12),
    };

    const parseResult = await selectionParser.parseServiceSelection(
        userInput.toString(),
        bookingsForParsing,
        conversationContext
    );

    return parseResult.success && parseResult.selectedId
        ? parseResult.selectedId
        : null;
};



function formatScheduleForAI(data: any, requestedDate?: string): string {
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

    days.forEach((day: any, index: number) => {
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
            time_periods.forEach((time: string) => {
                result += `• ${time}\n`;
            });
        } else if (index === 1 || index === 2) {
            // 2 и 3 день — только раннее и позднее время
            result += `🔸 **${formattedDate}**\n`;
            result += `• Есть окошки после ${earliest_slot} и до ${latest_slot}\n`;
        } else {
            // Остальные — только дата
            result += `▫️ **${formattedDate}**\n`;
        }

        result += `\n`;
    });

    return result.trim();
}

function getLastBotMessage(context: EnhancedState ): string {
    let lastBotMessage = "";

    console.log("getLastBotMessage", context.messages.length, context)
    for (let i = context.messages.length - 1; i >= 0; i--) {
        const it = context.messages[i];
        console.log(it, it.getType())
        if (it.getType() === "ai" && it.content) {
            lastBotMessage = it.content?.toString() || "";
            break;
        }
    }

    return lastBotMessage
}

function normalizePhoneNumber(phone: string): string {
    const digitsOnly = phone.replace(/\D/g, '');

    if (digitsOnly.length === 11 && digitsOnly.startsWith('8')) {
        return '+7' + digitsOnly.substring(1);
    } else if (digitsOnly.length === 11 && digitsOnly.startsWith('7')) {
        return '+' + digitsOnly;
    } else if (digitsOnly.length === 10) {
        return '+7' + digitsOnly;
    }

    return phone;
}


function formatDateForUser(date: Date): string {
    const options: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
    };
    return date.toLocaleDateString('ru-RU', options);
}

