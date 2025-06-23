// CascadingBookingFlow.ts - каскадный флоу записи с ИИ-парсингом
import { traceable } from "langsmith/traceable";
import { EnhancedState } from "@/modules/lang-graph/GraphController";
import { Logger } from "@/modules/logger/Logger";
import { LoggerFactory } from "@/modules/logger/LoggerFactory";
import {JsonCacheService} from "@/modules/integrations/y2clients/sync-data/YClientsCacheService";
import {BookingContextService} from "@/modules/db/services/booking/BookingContextService";
import {YClientsAPI} from "@/modules/integrations/y2clients/YClientsAPI";
import {ConversationContext, SelectionParserService} from "@/modules/integrations/SelectionParserService";
import {BRANCHES} from "@/modules/integrations/y2clients/sync-data/constants";
import {DIContainer} from "@/modules/di/DIContainer";
import {AIDateParserService} from "@/modules/integrations/y2clients/AIDateParserService";
import * as console from "node:console";

//todo: вынести настройку контекста в конфиг
export const select_branch = async (context: EnhancedState, params: {
    branch_id: number;
}) => {
    const logger = LoggerFactory.create("select_branch");

    try {
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const userInput = context?.currentHumanMessage?.content;
        let selectedBranchId: number | null = null;

        if (userInput) {

            const conversationContext: ConversationContext = {
                lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-6), // Последние 6 сообщений

            };


            let parseResult= await selectionParser.parseBranchSelection(userInput.toString(), BRANCHES, conversationContext);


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
                available_branches: BRANCHES
            };
        }

        const branch = await cacheService.getBranchById(selectedBranchId);
        if (!branch) {
            return {
                success: false,
                error: "Филиал не найден."
            };
        }

        await contextService.updateContext(context.userId, {
            branchId: selectedBranchId,
            stage: 'selecting_category'
        });

        const categories = await cacheService.getBranchCategories(selectedBranchId);

        if (categories.length === 0) {
            return {
                success: false,
                error: "В этом филиале нет доступных категорий услуг."
            };
        }

        const categoriesWithCounts = await Promise.all(
            categories.map(async category => {
                const services = await cacheService.getCategoryServices(selectedBranchId, category.id);
                return {
                    id: category.id,
                    title: category.title,
                    servicesCount: services.length
                };
            })
        );

        const categoriesString = categoriesWithCounts.filter((it: { servicesCount: number; title: string }) => it.servicesCount > 0 && !it.title.toLowerCase().includes("biglion"))
            .map((c: { id: any; title: any; }) => `• ID:${c.id} TITLE:${c.title}`)
            .join('\n');

        return {
            success: true,
            message: `Выбран филиал: ${branch.name}\n📍 ${branch.address}\n\n Выберите категорию услуг:\n${categoriesString} `,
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

export const select_category = async (context: EnhancedState, params: {
    category_id: number;
    user_name: string;
}) => {
    const logger = LoggerFactory.create("select_category");

    try {
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const bookingContext = await contextService.getContext(context.userId);
        if (!bookingContext?.branchId) {
            return {
                success: false,
                error: "Сначала выберите филиал."
            };
        }

        const userInput = context?.currentHumanMessage?.content;
        let selectedCategoryId: number | null = null;

        if (userInput) {
            const availableCategories = await cacheService.getBranchCategories(bookingContext.branchId);
            const categoriesForParsing = availableCategories.map(cat => ({
                id: cat.id,
                title: cat.title,
            }));

            const conversationContext: ConversationContext = {
                lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-6), // Последние 6 сообщений
                userName: params.user_name

            };

            let parseResult = await selectionParser.parseCategorySelection(userInput.toString(), categoriesForParsing, conversationContext);


            if (!parseResult.success || !parseResult.selectedId) {
                selectedCategoryId = params.category_id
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

        const services = await cacheService.getCategoryServices(
            bookingContext.branchId,
            selectedCategoryId
        );

        if (services.length === 0) {
            return {
                success: false,
                error: "В этой категории нет доступных услуг."
            };
        }

        const categoryName = await cacheService.getCategoryName(bookingContext.branchId, selectedCategoryId);


        await contextService.updateContext(context.userId, {
            categoryId: selectedCategoryId,
            stage: 'selecting_service'
        });

        const formattedServices = services.map(service => {
            const staffPrices = service.staff
                .map(s => s.price?.min || s.price?.max || service.price_max)
                .filter(p => p > 0);
            const minPrice = staffPrices.length > 0 ? Math.min(...staffPrices) : 0;
            const priceRange = minPrice > 0 ? `${minPrice}-${service.price_max}₽` : `до ${service.price_max}₽`;
            return {
                id: service.id,
                title: service.title,
                price: priceRange,
                duration: service.duration,
                description: service.comment,
                staffCount: service.staff.length
            };
        });

        const formattedServicesString = formattedServices
            .map((c: { id: any; title: any; }) => `• ID: ${c.id} TITLE: ${c.title}`)
            .join('\n');


        return {
            success: true,
            message: `Выбрана категория: ${categoryName}\n\nВыберите услугу:\n${formattedServicesString}\n`,
            next_step: "select_service"
        };

    } catch (error) {
        logger.error("Ошибка выбора категории", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать категорию."
        };
    }
}

export const select_service = async (context: EnhancedState, params: {
    service_id: number;
}) => {
    const logger = LoggerFactory.create("select_service");

    try {
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        // Получаем текущий контекст
        const bookingContext = await contextService.getContext(context.userId);
        if (!bookingContext?.branchId || !bookingContext?.categoryId) {
            return {
                success: false,
                error: "Сначала выберите филиал и категорию."
            };
        }

        const userInput = context?.currentHumanMessage?.content;
        let selectedServiceId: number | null = null;

        // Если ID не передан напрямую, пытаемся распарсить из пользовательского ввода
        if (userInput) {
            // Получаем доступные услуги для парсинга
            const availableServices = await cacheService.getCategoryServices(
                bookingContext.branchId,
                bookingContext.categoryId
            );
            const servicesForParsing = availableServices.map(service => ({
                id: service.id,
                title: service.title,
                description: service.comment
            }));

            const conversationContext: ConversationContext = {
                lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-6), // Последние 6 сообщений

            };

            let parseResult =  await selectionParser.parseServiceSelection(userInput.toString(), servicesForParsing, conversationContext);


            if (!parseResult.success || !parseResult.selectedId) {
                selectedServiceId = params.service_id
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

        const service = await cacheService.getServiceById(bookingContext.branchId, selectedServiceId);
        if (!service) {
            return {
                success: false,
                error: "Услуга не найдена."
            };
        }

        if (service.category_id !== bookingContext.categoryId) {
            return {
                success: false,
                error: "Услуга не принадлежит выбранной категории."
            };
        }

        if (service.staff.length === 0) {
            return {
                success: false,
                error: "Для этой услуги нет доступных мастеров."
            };
        }

        await contextService.updateContext(context.userId, {
            serviceId: selectedServiceId,
            stage: 'selecting_staff'
        });


        const formattedStaff = service.staff.map(staff => ({
            id: staff.id,
            name: staff.name,
            price: staff.price?.max ||  staff.price?.min || service.price_max
        }));

        const staffPrices = service.staff
            .map(s => s.price?.max ||  s.price?.min || service.price_max )
            .filter(p => p > 0);
        const minPrice = staffPrices.length > 0 ? Math.min(...staffPrices) : 0;
        const priceRange = minPrice > 0 ? `${minPrice}-${service.price_max}₽` : `до ${service.price_max}₽`;

        const formattedStaffString = formattedStaff
            .map((c) => `• ID: ${c.id} NAME: ${c.name} PRICE: ${c.price} `)
            .join('\n');
        return {
            success: true,
            message: `Выбрана услуга: ${service.title}\n💰 Цена: ${priceRange}\n⏰ Длительность: ${service.duration} мин\n\nВыберите мастера:\n${formattedStaffString}`,
            next_step: "select_staff"
        };

    } catch (error) {
        logger.error("Ошибка выбора услуги", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать услугу."
        };
    }
}

export const select_staff = async (context: EnhancedState, params: {
    staff_id: number;
}) => {
    const logger = LoggerFactory.create("select_staff");

    try {
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);

        const bookingContext = await contextService.getContext(context.userId);
        if (!bookingContext?.serviceId || !bookingContext?.branchId) {
            return {
                success: false,
                error: "Сначала выберите услугу."
            };
        }

        const userInput = context?.currentHumanMessage?.content;
        let selectedStaffId: number | null = null;

        if (userInput) {
            const availableStaff = await cacheService.getStaffForService(
                bookingContext.branchId,
                bookingContext.serviceId
            );
            const staffForParsing = availableStaff.map(staff => ({
                id: staff.id,
                title: staff.name,
                price: `Цена: ${staff.price ? `${staff.price?.max ||  staff.price?.min}₽` : 'по запросу'}`
            }));

            const conversationContext: ConversationContext = {
                lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
                lastUserMessage: userInput.toString(),
                messageHistory: context.messages.slice(-6), // Последние 6 сообщений

            };
            let parseResult = await selectionParser.parseStaffSelection(userInput.toString(), staffForParsing, conversationContext);


            if (!parseResult.success || !parseResult.selectedId) {
                selectedStaffId = params.staff_id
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

        const staffForService = await cacheService.getStaffForService(
            bookingContext.branchId,
            bookingContext.serviceId
        );

        const selectedStaff = staffForService.find(staff => staff.id === selectedStaffId);
        if (!selectedStaff) {
            return {
                success: false,
                error: "Мастер не доступен для выбранной услуги."
            };
        }

        await contextService.updateContext(context.userId, {
            staffId: selectedStaffId,
            stage: 'ready_for_date'
        });

        return {
            success: true,
            message: `Выбран мастер: ${selectedStaff.name}\n\nТеперь укажите желаемую дату записи.`,
            next_step: "get_available_times"
        };

    } catch (error) {
        logger.error("Ошибка выбора мастера", error as Error);
        return {
            success: false,
            error: "Не удалось выбрать мастера."
        };
    }
}

export const get_available_times = async (context: EnhancedState, params: {
    date_input: string; // "завтра", "понедельник", "25 июня", "2025-06-25"
}) =>
{
    const logger = LoggerFactory.create("get_available_times_with_ai");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
        const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
        const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);

        const bookingContext = await contextService.getContext(context.userId);
        if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId || !bookingContext.staffId) {
            return {
                success: false,
                error: "Не хватает данных для поиска времени. Начните сначала."
            };
        }

        const userInput = context?.currentHumanMessage?.content;
        let dateInput = params.date_input;

        if (!dateInput && userInput) {
            dateInput = userInput.toString();
        }

        if (!dateInput) {
            return {
                success: false,
                error: "Не указана дата для поиска времени"
            };
        }

        const parsedDateResult = await dateParser.parseDate(dateInput);

        if (!parsedDateResult.success || !parsedDateResult.date) {
            return {
                success: false,
                error: `Не удалось понять дату "${dateInput}". ${parsedDateResult.error || 'Попробуйте: "завтра", "понедельник" или "25 июня"'}`,
                debug_info: {
                    originalInput: dateInput,
                    parseResult: parsedDateResult
                }
            };
        }

        const parsedDate = parsedDateResult.date;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (parsedDate < today) {
            return {
                success: false,
                error: "Нельзя записаться на прошедшую дату. Выберите другую дату."
            };
        }

        const targetDate = parsedDate.toISOString().split('T')[0];

        const service = await cacheService.getServiceById(bookingContext.branchId, bookingContext.serviceId);
        const staff = await cacheService.getStaffById(
            bookingContext.branchId,
            bookingContext.serviceId,
            bookingContext.staffId
        );

        if (!service || !staff) {
            return {
                success: false,
                error: "Данные услуги или мастера не найдены"
            };
        }

        const endpoint = `/book_times/${bookingContext.branchId}/${staff.id}/${targetDate}`;
        const queryParams = new URLSearchParams();
        queryParams.append('service_ids[]', service.id.toString());

        const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);

        if (!result.success || !result.data || result.data.length === 0) {
            return {
                success: false,
                message: `На ${formatDateForUser(parsedDate)} нет свободного времени. Попробуйте другую дату.`,
                no_slots: true,
                requested_date: formatDateForUser(parsedDate),
                parsed_date_info: {
                    confidence: parsedDateResult.confidence,
                    explanation: parsedDateResult.explanation
                }
            };
        }

        const availableSlots = result.data
            .filter((slot: any) => slot.available !== false)
            .map((slot: any) => ({
                time: slot.time,
                formatted: formatTimeForUser(slot.time)
            }));

        if (availableSlots.length === 0) {
            return {
                success: false,
                message: `На ${formatDateForUser(parsedDate)} все время занято. Попробуйте другую дату.`,
                no_available_slots: true,
                requested_date: formatDateForUser(parsedDate)
            };
        }

        await contextService.updateContext(context.userId, {
            selectedDate: parsedDate,
            stage: 'selecting_time'
        });

        logger.info("Дата успешно распарсена", {
            originalInput: dateInput,
            parsedDate: targetDate,
            confidence: parsedDateResult.confidence,
            explanation: parsedDateResult.explanation
        });

        const availableTimesString = availableSlots
            .map((c: {time: string; }) => `• Слот в ${c.time}`)
            .join('\n');

        return {
            success: true,
            message: `Доступное время на ${formatDateForUser(parsedDate)}:\n\nВыберите подходящее время:\n${availableTimesString}`,
            next_step: "ready_for_booking"
        };

    } catch (error) {
        logger.error("Ошибка поиска времени с ИИ-парсингом", error as Error);
        return {
            success: false,
            error: "Не удалось найти доступное время. Попробуйте позже."
        };
    }
}

// export const select_time = async (context: EnhancedState, params: {
//     selected_time: string; // "14:30"
// }) =>
// {
//     const logger = LoggerFactory.create("select_time");
//
//     try {
//         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);
//
//         // Получаем контекст записи
//         const bookingContext = await contextService.getContext(context.userId);
//         if (!bookingContext || !bookingContext.selectedDate || bookingContext.stage !== 'selecting_time') {
//             return {
//                 success: false,
//                 error: "Сначала выберите дату и получите доступное время."
//             };
//         }
//
//         const userInput = context?.currentHumanMessage?.content;
//         let selectedTime = params.selected_time;
//
//         if (!selectedTime && userInput) {
//             const targetDate = bookingContext.selectedDate.toISOString().split('T')[0];
//
//             const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//             const service = await cacheService.getServiceById(bookingContext.branchId, bookingContext.serviceId);
//             const staff = await cacheService.getStaffById(
//                 bookingContext.branchId,
//                 bookingContext.serviceId,
//                 bookingContext.staffId
//             );
//
//             const endpoint = `/book_times/${bookingContext.branchId}/${staff.id}/${targetDate}`;
//             const queryParams = new URLSearchParams();
//             queryParams.append('service_ids[]', service.id.toString());
//
//             const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);
//
//             if (result.success && result.data) {
//                 const availableSlots = result.data
//                     .filter((slot: any) => slot.available !== false)
//                     .map((slot: any) => ({
//                         id: slot.time.replace(':', ''), // Используем время как ID
//                         title: formatTimeForUser(slot.time),
//                         description: slot.time
//                     }));
//
//                 // Сначала пытаемся простой парсинг
//                 let parseResult =  await selectionParser.parseTimeSelection(userInput.toString(), availableSlots);
//
//
//                 if (!parseResult.success || !parseResult.selectedId) {
//                     return {
//                         success: false,
//                         needClarification: true,
//                         error: "Не удалось определить выбранное время",
//                         suggestions: availableSlots.slice(0, 3).map(s => s.title),
//                         available_times: availableSlots
//                     };
//                 }
//
//                 // Находим соответствующий слот
//                 const selectedSlot = availableSlots.find(slot => slot.id === parseResult.selectedId.toString());
//                 if (selectedSlot) {
//                     selectedTime = selectedSlot.description;
//                 }
//             }
//         }
//
//         if (!selectedTime) {
//             return {
//                 success: false,
//                 needClarification: true,
//                 error: "Не указано время записи"
//             };
//         }
//
//         // Обновляем контекст
//         await contextService.updateContext(context.userId, {
//             selectedTime: selectedTime,
//             stage: 'ready_for_booking'
//         });
//
//         return {
//             success: true,
//             message: `Выбрано время: ${formatTimeForUser(selectedTime)}\n\nТеперь укажите ваши данные для записи:\n- Имя\n- Телефон\n- Комментарий (необязательно)`,
//             selected_time: {
//                 time: selectedTime,
//                 formatted: formatTimeForUser(selectedTime)
//             },
//             ready_for_booking: true,
//             next_step: "book_appointment"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка выбора времени", error as Error);
//         return {
//             success: false,
//             error: "Не удалось выбрать время."
//         };
//     }
// }

export const book_appointment = async (context: EnhancedState, params: {
    selected_time: string;
    client_name: string;
    client_phone: string;
    comment?: string;
}) =>
{
    const logger = LoggerFactory.create("book_appointment");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
        const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);

        const bookingContext = await contextService.getContext(context.userId);

        console.log(1, bookingContext)

        if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId ||
            !bookingContext.staffId || !bookingContext.selectedDate) {
            return {
                success: false,
                error: "Не хватает данных для записи. Начните процесс заново."
            };
        }


        const selectedTime = params.selected_time || bookingContext.selectedTime;

        if (!selectedTime) {
            return {
                success: false,
                error: "Не указано время записи."
            };
        }


        const [service, staff, branch] = await Promise.all([
            cacheService.getServiceById(bookingContext.branchId, bookingContext.serviceId),
            cacheService.getStaffById(bookingContext.branchId, bookingContext.serviceId, bookingContext.staffId),
            cacheService.getBranchById(bookingContext.branchId)
        ]);

        if (!service || !staff || !branch) {
            return {
                success: false,
                error: "Ошибка получения данных для записи"
            };
        }

        const selectedDate = new Date(bookingContext.selectedDate);
        const datetime = `${selectedDate.toISOString().split('T')[0]}T${selectedTime}:00+03:00`;

        const bookingData = {
            phone: normalizePhoneNumber(params.client_phone),
            fullname: params.client_name,
            email: "nety@nety.ru",
            appointments: [{
                id: 1,
                services: [service.id],
                staff_id: staff.id,
                datetime: datetime,
                custom_fields: {}
            }],
            comment: params.comment || "",
        };

        const result = await yclientsAPI.makeRequest(`/book_record/${bookingContext.branchId}`, 'POST', bookingData);

        if (!result.success) {
            return {
                success: false,
                error: result.meta?.message || "Не удалось создать запись"
            };
        }


        await contextService.clearContext(context.userId);

        logger.info("Запись успешно создана", {
            booking_id: result.data.id,
            client_phone: params.client_phone,
            datetime: datetime
        });

        const categoryName = await cacheService.getCategoryName(bookingContext.branchId, service.category_id);

        return {
            success: true,
            message: `🎉 Запись создана успешно!

📋 Номер записи: ${result.data.id}
📅 Дата и время: ${formatDateForUser(selectedDate)} в ${selectedTime}
🏢 Филиал: ${branch.name}
📍 Адрес: ${branch.address}
👩‍💼 Мастер: ${staff.name}
💼 Услуга: ${service.title}
👤 Клиент: ${params.client_name}
📞 Телефон: ${params.client_phone}

Ждем вас! 😊`,
            booking_details: {
                id: result.data.id,
                datetime: datetime,
                formatted_datetime: `${formatDateForUser(selectedDate)} в ${selectedTime}`,
                branch: {
                    id: branch.id,
                    name: branch.name,
                    address: branch.address
                },
                service: {
                    id: service.id,
                    name: service.title,
                    category: categoryName
                },
                staff: {
                    id: staff.id,
                    name: staff.name
                },
                client: {
                    name: params.client_name,
                    phone: params.client_phone
                }
            },
            completed: true
        };

    } catch (error) {
        logger.error("Ошибка создания записи", error as Error);
        return {
            success: false,
            error: "Не удалось создать запись. Попробуйте позже или обратитесь к администратору."
        };
    }
}

// Дополнительные функции для отладки и работы с существующими записями

// Получение контекста для проверки состояния
export const get_booking_status = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("get_booking_status");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);

        const bookingContext = await contextService.getContext(context.userId);

        console.log(1, bookingContext)
        if (!bookingContext) {
            return {
                success: true,
                message: "Процесс записи не начат. Выберите филиал для начала записи:",
                stage: "not_started",
                available_branches: [
                    { id: 490462, name: "Cherry Town Спортивная" },
                    { id: 490480, name: "Cherry Town Семёновская" },
                    { id: 307277, name: "Cherry Town ВДНХ" },
                    { id: 1081321, name: "Cherry Town Пушкинская" }
                ]
            };
        }

        let statusMessage = "Текущий статус записи:\n";
        let contextInfo: any = {
            stage: bookingContext.stage
        };

        // Собираем информацию о выбранных элементах
        if (bookingContext.branchId) {
            const branch = await cacheService.getBranchById(bookingContext.branchId);
            if (branch) {
                statusMessage += `🏢 Филиал: ${branch.name}\n`;
                contextInfo.branch = { id: branch.id, name: branch.name };
            }
        }

        if (bookingContext.categoryId && bookingContext.branchId) {
            const categoryName = await cacheService.getCategoryName(bookingContext.branchId, bookingContext.categoryId);
            statusMessage += `📂 Категория: ${categoryName}\n`;
            contextInfo.category = { id: bookingContext.categoryId, name: categoryName };
        }

        if (bookingContext.serviceId && bookingContext.branchId) {
            const service = await cacheService.getServiceById(bookingContext.branchId, bookingContext.serviceId);
            if (service) {
                statusMessage += `💼 Услуга: ${service.title}\n`;
                contextInfo.service = { id: service.id, name: service.title };
            }
        }

        if (bookingContext.staffId && bookingContext.branchId && bookingContext.serviceId) {
            const staff = await cacheService.getStaffById(
                bookingContext.branchId,
                bookingContext.serviceId,
                bookingContext.staffId
            );
            if (staff) {
                statusMessage += `👩‍💼 Мастер: ${staff.name}\n`;
                contextInfo.staff = { id: staff.id, name: staff.name };
            }
        }

        if (bookingContext.selectedDate) {
            statusMessage += `📅 Дата: ${formatDateForUser(bookingContext.selectedDate)}\n`;
            contextInfo.date = {
                date: bookingContext.selectedDate.toISOString().split('T')[0],
                formatted: formatDateForUser(bookingContext.selectedDate)
            };
        }

        if (bookingContext.selectedTime) {
            statusMessage += `⏰ Время: ${formatTimeForUser(bookingContext.selectedTime)}\n`;
            contextInfo.time = {
                time: bookingContext.selectedTime,
                formatted: formatTimeForUser(bookingContext.selectedTime)
            };
        }

        // Определяем следующий шаг
        let nextStep = "";
        switch (bookingContext.stage) {
            case 'selecting_category':
                nextStep = "Выберите категорию услуг";
                break;
            case 'selecting_service':
                nextStep = "Выберите услугу";
                break;
            case 'selecting_staff':
                nextStep = "Выберите мастера";
                break;
            case 'ready_for_date':
                nextStep = "Укажите желаемую дату";
                break;
            case 'selecting_time':
                nextStep = "Выберите время из доступных слотов";
                break;
            case 'ready_for_booking':
                nextStep = "Укажите данные для записи (имя, телефон)";
                break;
            default:
                nextStep = "Продолжите процесс записи";
        }

        statusMessage += `\n${nextStep}`;

        return {
            success: true,
            message: statusMessage,
            context: contextInfo,
            stage: bookingContext.stage,
            next_step: nextStep
        };

    } catch (error) {
        logger.error("Ошибка получения статуса", error as Error);
        return {
            success: false,
            error: "Не удалось получить статус записи."
        };
    }
}

// Очистка контекста записи
export const clear_booking = async (context: EnhancedState) => {
    const logger = LoggerFactory.create("clear_booking");

    try {
        const contextService = DIContainer.get<BookingContextService>(BookingContextService);
        await contextService.clearContext(context.userId);

        return {
            success: true,
            message: "Процесс записи сброшен. Можете начать заново, выбрав филиал."
        };

    } catch (error) {
        logger.error("Ошибка очистки записи", error as Error);
        return {
            success: false,
            error: "Не удалось сбросить процесс записи."
        };
    }
}

function formatDateForUser(date: Date): string {
    const options: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
    };
    return date.toLocaleDateString('ru-RU', options);
}

function formatTimeForUser(time: string): string {
    return time.slice(0, 5);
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



// Функция инициализации сервисов
export function initializeCascadingServices(
    cacheService: JsonCacheService,
    contextService: BookingContextService,
    yclientsAPI: YClientsAPI,
    selectionParser: SelectionParserService,
    aIDateParserService: AIDateParserService,
) {
    DIContainer.register(SelectionParserService, selectionParser);
    DIContainer.register(JsonCacheService, cacheService);
    DIContainer.register(BookingContextService, contextService);
    DIContainer.register(YClientsAPI, yclientsAPI);
    DIContainer.register(AIDateParserService, aIDateParserService);
}