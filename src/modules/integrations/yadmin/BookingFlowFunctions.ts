import {EnhancedState} from "@/modules/lang-graph/GraphController";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {UserService} from "@/modules/db/services/user/UserService";
import {DIContainer} from "@/modules/di/DIContainer";
import {BookingContextService} from "@/modules/db/services/booking/BookingContextService";
import {ConversationContext, SelectionParserService} from "@/modules/integrations/SelectionParserService";
import {YadminApiClientFactory} from "@/modules/integrations/yadmin/YadminApiClientFactory";
import {EnvConfigManager} from "@/modules/config/EnvConfigManager";
import {ICompany, IServiceCategory, IServiceStaff} from "@/modules/integrations/yadmin/interfaces";
import {YClientsAPI} from "@/modules/integrations/y2clients/YClientsAPI";
import {AIDateParserService} from "@/modules/integrations/y2clients/AIDateParserService";
import YadminApiClient from "@/modules/integrations/yadmin/YadminApiClient";
import console from "node:console";


const envConfigManager = new EnvConfigManager();
const yAdminApi = YadminApiClientFactory.create(envConfigManager.getYAdminApiConfig())


export function initializeCascadingServices(
    contextService: BookingContextService,
    yadminAPI: YadminApiClient,
    selectionParser: SelectionParserService,
    aIDateParserService: AIDateParserService,
) {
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

function formatScheduleForAI(data: any): string {
    if (!data.success || !Array.isArray(data.data)) {
        return "❌ Расписание недоступно";
    }

    const days = data.data;
    let result = "📅 **ДОСТУПНОЕ РАСПИСАНИЕ**\n\n";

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
            result += `• С ${earliest_slot} до ${latest_slot}\n`;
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

    for (let i = context.messages.length - 1; i >= 0; i--) {
        const it = context.messages[i];
        if (it.getType() === "ai") {
            lastBotMessage = it.content?.toString() || "";
            break;
        }
    }

    return lastBotMessage
}