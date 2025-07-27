// // CascadingBookingFlow.ts - каскадный флоу записи с ИИ-парсингом
// import { traceable } from "langsmith/traceable";
// import { EnhancedState } from "@/modules/lang-graph/GraphController";
// import { Logger } from "@/modules/logger/Logger";
// import { LoggerFactory } from "@/modules/logger/LoggerFactory";
// import {JsonCacheService} from "@/modules/integrations/y2clients/sync-data/YClientsCacheService";
// import {BookingContextService} from "@/modules/db/services/booking/BookingContextService";
// import {YClientsAPI} from "@/modules/integrations/y2clients/YClientsAPI";
// import {ConversationContext, SelectionParserService} from "@/modules/integrations/SelectionParserService";
// import {BRANCHES} from "@/modules/integrations/y2clients/sync-data/constants";
// import {DIContainer} from "@/modules/di/DIContainer";
// import {AIDateParserService} from "@/modules/integrations/y2clients/AIDateParserService";
// import * as console from "node:console";
// import {AdvancedRescheduleAnalyzer} from "@/modules/integrations/y2clients/AdvancedRescheduleAnalyzer";
//
// //todo: вынести настройку контекста в конфиг
// export const select_branch = async (context: EnhancedState, params: {
//     branch_id: number;
// }) => {
//     const logger = LoggerFactory.create("select_branch");
//
//     try {
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
//         const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);
//
//         const userInput = context?.currentHumanMessage?.content;
//         let selectedBranchId: number | null = null;
//
//         if (userInput) {
//
//             const conversationContext: ConversationContext = {
//                 lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
//                 lastUserMessage: userInput.toString(),
//                 messageHistory: context.messages.slice(-6), // Последние 6 сообщений
//
//             };
//
//
//             let parseResult= await selectionParser.parseBranchSelection(userInput.toString(), BRANCHES, conversationContext);
//
//             if (!parseResult.success || !parseResult.selectedId) {
//                 selectedBranchId = params.branch_id
//             }
//             else {
//                 selectedBranchId = parseResult.selectedId;
//             }
//
//         }
//
//         if (!selectedBranchId) {
//             return {
//                 success: false,
//                 needClarification: true,
//                 error: "Не указан филиал",
//                 available_branches: BRANCHES
//             };
//         }
//         const branch = await cacheService.getBranchById(selectedBranchId);
//         if (!branch) {
//             return {
//                 success: false,
//                 error: "Филиал не найден."
//             };
//         }
//
//         await contextService.updateContext(context.userId, {
//             branchId: selectedBranchId,
//             stage: 'selecting_category'
//         });
//
//         const categories = await cacheService.getBranchCategories(selectedBranchId);
//
//         if (categories.length === 0) {
//             return {
//                 success: false,
//                 error: "В этом филиале нет доступных категорий услуг."
//             };
//         }
//
//         const categoriesWithCounts = await Promise.all(
//             categories.map(async category => {
//                 const services = await cacheService.getCategoryServices(selectedBranchId, category.id);
//                 return {
//                     id: category.id,
//                     title: category.title,
//                     servicesCount: services.length
//                 };
//             })
//         );
//
//         const categoriesString = categoriesWithCounts.filter((it: { servicesCount: number; title: string }) => it.servicesCount > 0 && !it.title.toLowerCase().includes("biglion"))
//             .map((c: { id: any; title: any; }) => `• ID:${c.id} TITLE:${c.title}`)
//             .join('\n');
//
//         return {
//             success: true,
//             message: `Выбран филиал: ${branch.name}\n📍 ${branch.address}\n\n Выберите категорию услуг:\n${categoriesString} `,
//             next_step: "select_category"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка выбора филиала", error as Error);
//         return {
//             success: false,
//             error: "Не удалось выбрать филиал."
//         };
//     }
// }
//
// export const select_category = async (context: EnhancedState, params: {
//     category_id: number;
//     user_name: string;
// }) => {
//     const logger = LoggerFactory.create("select_category");
//
//     try {
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
//         const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);
//
//         const bookingContext = await contextService.getContext(context.userId);
//         console.log("bookingContext", bookingContext)
//         if (!bookingContext?.branchId) {
//             return {
//                 success: false,
//                 error: "Сначала выберите филиал."
//             };
//         }
//
//         const userInput = context?.currentHumanMessage?.content;
//         let selectedCategoryId: number | null = null;
//
//         if (userInput) {
//             const availableCategories = await cacheService.getBranchCategories(bookingContext.branchId);
//             const categoriesForParsing = availableCategories.map(cat => ({
//                 id: cat.id,
//                 title: cat.title,
//             }));
//
//             const conversationContext: ConversationContext = {
//                 lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
//                 lastUserMessage: userInput.toString(),
//                 messageHistory: context.messages.slice(-6), // Последние 6 сообщений
//                 userName: params.user_name
//
//             };
//
//             let parseResult = await selectionParser.parseCategorySelection(userInput.toString(), categoriesForParsing, conversationContext);
//
//
//             if (!parseResult.success || !parseResult.selectedId) {
//                 selectedCategoryId = params.category_id
//             }
//             else {
//                 selectedCategoryId = parseResult.selectedId;
//             }
//         }
//
//         if (!selectedCategoryId) {
//             return {
//                 success: false,
//                 needClarification: true,
//                 error: "Не указана категория"
//             };
//         }
//
//         const services = await cacheService.getCategoryServices(
//             bookingContext.branchId,
//             selectedCategoryId
//         );
//
//         if (services.length === 0) {
//             return {
//                 success: false,
//                 error: "В этой категории нет доступных услуг."
//             };
//         }
//
//         const categoryName = await cacheService.getCategoryName(bookingContext.branchId, selectedCategoryId);
//
//
//         await contextService.updateContext(context.userId, {
//             categoryId: selectedCategoryId,
//             stage: 'selecting_service'
//         });
//
//         const formattedServices = services.map(service => {
//             const staffPrices = service.staff
//                 .map(s => s.price?.min || s.price?.max || service.price_max)
//                 .filter(p => p > 0);
//             const minPrice = staffPrices.length > 0 ? Math.min(...staffPrices) : 0;
//             const priceRange = minPrice > 0 ? `${minPrice}-${service.price_max}₽` : `до ${service.price_max}₽`;
//             return {
//                 id: service.id,
//                 title: service.title,
//                 price: priceRange,
//                 duration: service.duration,
//                 description: service.comment,
//                 staffCount: service.staff.length
//             };
//         });
//
//         const formattedServicesString = formattedServices
//             .map((c: { id: any; title: any; }) => `• ID: ${c.id} TITLE: ${c.title}`)
//             .join('\n');
//
//
//         return {
//             success: true,
//             message: `Выбрана категория: ${categoryName}\n\nВыберите услугу:\n${formattedServicesString}\n`,
//             next_step: "select_service"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка выбора категории", error as Error);
//         return {
//             success: false,
//             error: "Не удалось выбрать категорию."
//         };
//     }
// }
//
// export const select_service = async (context: EnhancedState, params: {
//     service_id: number;
// }) => {
//     const logger = LoggerFactory.create("select_service");
//
//     try {
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
//         const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);
//
//         // Получаем текущий контекст
//         const bookingContext = await contextService.getContext(context.userId);
//         console.log("bookingContext", bookingContext)
//         if (!bookingContext?.branchId || !bookingContext?.categoryId) {
//             return {
//                 success: false,
//                 error: "Сначала выберите филиал и категорию."
//             };
//         }
//
//         const userInput = context?.currentHumanMessage?.content;
//         let selectedServiceId: number | null = null;
//
//         // Если ID не передан напрямую, пытаемся распарсить из пользовательского ввода
//         if (userInput) {
//             // Получаем доступные услуги для парсинга
//             const availableServices = await cacheService.getCategoryServices(
//                 bookingContext.branchId,
//                 bookingContext.categoryId
//             );
//             const servicesForParsing = availableServices.map(service => ({
//                 id: service.id,
//                 title: service.title,
//                 description: service.comment
//             }));
//
//             const conversationContext: ConversationContext = {
//                 lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
//                 lastUserMessage: userInput.toString(),
//                 messageHistory: context.messages.slice(-6), // Последние 6 сообщений
//
//             };
//
//             let parseResult =  await selectionParser.parseServiceSelection(userInput.toString(), servicesForParsing, conversationContext);
//
//
//             if (!parseResult.success || !parseResult.selectedId) {
//                 selectedServiceId = params.service_id
//             }
//             else  {
//                 selectedServiceId = parseResult.selectedId;
//             }
//         }
//
//         if (!selectedServiceId) {
//             return {
//                 success: false,
//                 needClarification: true,
//                 error: "Не указана услуга"
//             };
//         }
//
//         const service = await cacheService.getServiceById(bookingContext.branchId, selectedServiceId);
//         if (!service) {
//             return {
//                 success: false,
//                 error: "Услуга не найдена."
//             };
//         }
//
//         if (service.category_id !== bookingContext.categoryId) {
//             return {
//                 success: false,
//                 error: "Услуга не принадлежит выбранной категории."
//             };
//         }
//
//         if (service.staff.length === 0) {
//             return {
//                 success: false,
//                 error: "Для этой услуги нет доступных мастеров."
//             };
//         }
//
//         await contextService.updateContext(context.userId, {
//             serviceId: selectedServiceId,
//             stage: 'selecting_staff'
//         });
//
//
//         const formattedStaff = service.staff.map(staff => ({
//             id: staff.id,
//             name: staff.name,
//             price: staff.price?.max ||  staff.price?.min || service.price_max
//         }));
//
//         const staffPrices = service.staff
//             .map(s => s.price?.max ||  s.price?.min || service.price_max )
//             .filter(p => p > 0);
//         const minPrice = staffPrices.length > 0 ? Math.min(...staffPrices) : 0;
//         const priceRange = minPrice > 0 ? `${minPrice}-${service.price_max}₽` : `до ${service.price_max}₽`;
//
//         const formattedStaffString = formattedStaff
//             .map((c) => `• ID: ${c.id} NAME: ${c.name} PRICE: ${c.price} `)
//             .join('\n');
//         return {
//             success: true,
//             message: `Выбрана услуга: ${service.title}\n💰 Цена: ${priceRange}\n⏰ Длительность: ${service.duration/60} мин\n\nВыберите мастера:\n${formattedStaffString}`,
//             next_step: "select_staff"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка выбора услуги", error as Error);
//         return {
//             success: false,
//             error: "Не удалось выбрать услугу."
//         };
//     }
// }
//
// export const select_staff = async (context: EnhancedState, params: {
//     staff_id: number;
// }) => {
//     const logger = LoggerFactory.create("select_staff");
//
//     try {
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
//         const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);
//
//         const bookingContext = await contextService.getContext(context.userId);
//         console.log("bookingContext", bookingContext)
//         if (!bookingContext?.serviceId || !bookingContext?.branchId) {
//             return {
//                 success: false,
//                 error: "Сначала выберите услугу."
//             };
//         }
//
//         const userInput = context?.currentHumanMessage?.content;
//         let selectedStaffId: number | null = null;
//
//         if (userInput) {
//             const availableStaff = await cacheService.getStaffForService(
//                 bookingContext.branchId,
//                 bookingContext.serviceId
//             );
//             const staffForParsing = availableStaff.map(staff => ({
//                 id: staff.id,
//                 title: staff.name,
//                 price: `Цена: ${staff.price ? `${staff.price?.max ||  staff.price?.min}₽` : 'по запросу'}`
//             }));
//
//             const conversationContext: ConversationContext = {
//                 lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
//                 lastUserMessage: userInput.toString(),
//                 messageHistory: context.messages.slice(-6), // Последние 6 сообщений
//
//             };
//             let parseResult = await selectionParser.parseStaffSelection(userInput.toString(), staffForParsing, conversationContext);
//
//
//             if (!parseResult.success || !parseResult.selectedId) {
//                 selectedStaffId = params.staff_id
//             }
//             else {
//                 selectedStaffId = parseResult.selectedId;
//             }
//
//
//         }
//
//         if (!selectedStaffId) {
//             return {
//                 success: false,
//                 needClarification: true,
//                 error: "Не указан мастер"
//             };
//         }
//
//         const staffForService = await cacheService.getStaffForService(
//             bookingContext.branchId,
//             bookingContext.serviceId
//         );
//
//         const selectedStaff = staffForService.find(staff => staff.id === selectedStaffId);
//         if (!selectedStaff) {
//             return {
//                 success: false,
//                 error: "Мастер не доступен для выбранной услуги."
//             };
//         }
//
//         await contextService.updateContext(context.userId, {
//             staffId: selectedStaffId,
//             stage: 'ready_for_date'
//         });
//
//         return {
//             success: true,
//             message: `Выбран мастер: ${selectedStaff.name}\n\nТеперь укажите желаемую дату записи.`,
//             next_step: "get_available_times"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка выбора мастера", error as Error);
//         return {
//             success: false,
//             error: "Не удалось выбрать мастера."
//         };
//     }
// }
//
// export const get_available_times = async (context: EnhancedState, params: {
//     date_input: string; // "завтра", "понедельник", "25 июня", "2025-06-25"
// }) =>
// {
//     const logger = LoggerFactory.create("get_available_times_with_ai");
//
//     try {
//         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//         const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);
//
//         const bookingContext = await contextService.getContext(context.userId);
//         if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId || !bookingContext.staffId) {
//             return {
//                 success: false,
//                 error: "Не хватает данных для поиска времени. Начните сначала."
//             };
//         }
//
//         const userInput = context?.currentHumanMessage?.content;
//         let dateInput = params.date_input;
//
//         if (!dateInput && userInput) {
//             dateInput = userInput.toString();
//         }
//
//         if (!dateInput) {
//             return {
//                 success: false,
//                 error: "Не указана дата для поиска времени"
//             };
//         }
//
//         const parsedDateResult = await dateParser.parseDate(dateInput);
//
//         if (!parsedDateResult.success || !parsedDateResult.date) {
//             return {
//                 success: false,
//                 error: `Не удалось понять дату "${dateInput}". ${parsedDateResult.error || 'Попробуйте: "завтра", "понедельник" или "25 июня"'}`,
//                 debug_info: {
//                     originalInput: dateInput,
//                     parseResult: parsedDateResult
//                 }
//             };
//         }
//
//         const parsedDate = parsedDateResult.date;
//
//         const today = new Date();
//         today.setHours(3, 0, 0, 0);
//
//         if (parsedDate < today) {
//             return {
//                 success: false,
//                 error: "Нельзя записаться на прошедшую дату. Выберите другую дату."
//             };
//         }
//
//         const targetDate = parsedDate.toISOString().split('T')[0];
//
//         const service = await cacheService.getServiceById(bookingContext.branchId, bookingContext.serviceId);
//         const staff = await cacheService.getStaffById(
//             bookingContext.branchId,
//             bookingContext.serviceId,
//             bookingContext.staffId
//         );
//
//         if (!service || !staff) {
//             return {
//                 success: false,
//                 error: "Данные услуги или мастера не найдены"
//             };
//         }
//
//         const endpoint = `/book_times/${bookingContext.branchId}/${staff.id}/${targetDate}`;
//         const queryParams = new URLSearchParams();
//         queryParams.append('service_ids[]', service.id.toString());
//
//         const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);
//
//         if (!result.success || !result.data || result.data.length === 0) {
//             return {
//                 success: false,
//                 message: `На ${formatDateForUser(parsedDate)} нет свободного времени. Попробуйте другую дату.`,
//                 no_slots: true,
//                 requested_date: formatDateForUser(parsedDate),
//                 parsed_date_info: {
//                     confidence: parsedDateResult.confidence,
//                     explanation: parsedDateResult.explanation
//                 }
//             };
//         }
//
//         const availableSlots = result.data
//             .filter((slot: any) => slot.available !== false)
//             .map((slot: any) => ({
//                 time: slot.time,
//                 formatted: formatTimeForUser(slot.time)
//             }));
//
//         if (availableSlots.length === 0) {
//             return {
//                 success: false,
//                 message: `На ${formatDateForUser(parsedDate)} все время занято. Попробуйте другую дату.`,
//                 no_available_slots: true,
//                 requested_date: formatDateForUser(parsedDate)
//             };
//         }
//
//         await contextService.updateContext(context.userId, {
//             selectedDate: parsedDate,
//             stage: 'selecting_time'
//         });
//
//         logger.info("Дата успешно распарсена", {
//             originalInput: dateInput,
//             parsedDate: targetDate,
//             confidence: parsedDateResult.confidence,
//             explanation: parsedDateResult.explanation
//         });
//
//         const availableTimesString = availableSlots
//             .map((c: {time: string; }) => `• Слот в ${c.time}`)
//             .join('\n');
//
//         return {
//             success: true,
//             message: `Доступное время на ${formatDateForUser(parsedDate)}:\n\nВыберите подходящее время:\n${availableTimesString}`,
//             next_step: "ready_for_booking"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка поиска времени с ИИ-парсингом", error as Error);
//         return {
//             success: false,
//             error: "Не удалось найти доступное время. Попробуйте позже."
//         };
//     }
// }
//
// // export const select_time = async (context: EnhancedState, params: {
// //     selected_time: string; // "14:30"
// // }) =>
// // {
// //     const logger = LoggerFactory.create("select_time");
// //
// //     try {
// //         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
// //         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
// //         const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);
// //
// //         // Получаем контекст записи
// //         const bookingContext = await contextService.getContext(context.userId);
// //         if (!bookingContext || !bookingContext.selectedDate || bookingContext.stage !== 'selecting_time') {
// //             return {
// //                 success: false,
// //                 error: "Сначала выберите дату и получите доступное время."
// //             };
// //         }
// //
// //         const userInput = context?.currentHumanMessage?.content;
// //         let selectedTime = params.selected_time;
// //
// //         if (!selectedTime && userInput) {
// //             const targetDate = bookingContext.selectedDate.toISOString().split('T')[0];
// //
// //             const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
// //             const service = await cacheService.getServiceById(bookingContext.branchId, bookingContext.serviceId);
// //             const staff = await cacheService.getStaffById(
// //                 bookingContext.branchId,
// //                 bookingContext.serviceId,
// //                 bookingContext.staffId
// //             );
// //
// //             const endpoint = `/book_times/${bookingContext.branchId}/${staff.id}/${targetDate}`;
// //             const queryParams = new URLSearchParams();
// //             queryParams.append('service_ids[]', service.id.toString());
// //
// //             const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);
// //
// //             if (result.success && result.data) {
// //                 const availableSlots = result.data
// //                     .filter((slot: any) => slot.available !== false)
// //                     .map((slot: any) => ({
// //                         id: slot.time.replace(':', ''), // Используем время как ID
// //                         title: formatTimeForUser(slot.time),
// //                         description: slot.time
// //                     }));
// //
// //                 // Сначала пытаемся простой парсинг
// //                 let parseResult =  await selectionParser.parseTimeSelection(userInput.toString(), availableSlots);
// //
// //
// //                 if (!parseResult.success || !parseResult.selectedId) {
// //                     return {
// //                         success: false,
// //                         needClarification: true,
// //                         error: "Не удалось определить выбранное время",
// //                         suggestions: availableSlots.slice(0, 3).map(s => s.title),
// //                         available_times: availableSlots
// //                     };
// //                 }
// //
// //                 // Находим соответствующий слот
// //                 const selectedSlot = availableSlots.find(slot => slot.id === parseResult.selectedId.toString());
// //                 if (selectedSlot) {
// //                     selectedTime = selectedSlot.description;
// //                 }
// //             }
// //         }
// //
// //         if (!selectedTime) {
// //             return {
// //                 success: false,
// //                 needClarification: true,
// //                 error: "Не указано время записи"
// //             };
// //         }
// //
// //         // Обновляем контекст
// //         await contextService.updateContext(context.userId, {
// //             selectedTime: selectedTime,
// //             stage: 'ready_for_booking'
// //         });
// //
// //         return {
// //             success: true,
// //             message: `Выбрано время: ${formatTimeForUser(selectedTime)}\n\nТеперь укажите ваши данные для записи:\n- Имя\n- Телефон\n- Комментарий (необязательно)`,
// //             selected_time: {
// //                 time: selectedTime,
// //                 formatted: formatTimeForUser(selectedTime)
// //             },
// //             ready_for_booking: true,
// //             next_step: "book_appointment"
// //         };
// //
// //     } catch (error) {
// //         logger.error("Ошибка выбора времени", error as Error);
// //         return {
// //             success: false,
// //             error: "Не удалось выбрать время."
// //         };
// //     }
// // }
//
// export const book_appointment = async (context: EnhancedState, params: {
//     selected_time: string;
//     client_name: string;
//     client_phone: string;
//     comment?: string;
// }) =>
// {
//     const logger = LoggerFactory.create("book_appointment");
//
//     try {
//         const contextService = DIContainer.get<BookingContextService>(BookingContextService);
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//
//         const bookingContext = await contextService.getContext(context.userId);
//
//         console.log(1, bookingContext)
//
//         if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId ||
//             !bookingContext.staffId || !bookingContext.selectedDate) {
//             return {
//                 success: false,
//                 error: "Не хватает данных для записи. Начните процесс заново."
//             };
//         }
//
//
//         const selectedTime = params.selected_time || bookingContext.selectedTime;
//
//         if (!selectedTime) {
//             return {
//                 success: false,
//                 error: "Не указано время записи."
//             };
//         }
//
//
//         const [service, staff, branch] = await Promise.all([
//             cacheService.getServiceById(bookingContext.branchId, bookingContext.serviceId),
//             cacheService.getStaffById(bookingContext.branchId, bookingContext.serviceId, bookingContext.staffId),
//             cacheService.getBranchById(bookingContext.branchId)
//         ]);
//
//         if (!service || !staff || !branch) {
//             return {
//                 success: false,
//                 error: "Ошибка получения данных для записи"
//             };
//         }
//
//         const selectedDate = new Date(bookingContext.selectedDate);
//         const datetime = `${selectedDate.toISOString().split('T')[0]}T${selectedTime}:00+03:00`;
//
//         const bookingData = {
//             phone: normalizePhoneNumber(params.client_phone),
//             fullname: params.client_name,
//             email: "nety@nety.ru",
//             appointments: [{
//                 id: 1,
//                 services: [service.id],
//                 staff_id: staff.id,
//                 datetime: datetime,
//                 custom_fields: {}
//             }],
//             comment: params.comment || "",
//         };
//
//         const result = await yclientsAPI.makeRequest(`/book_record/${bookingContext.branchId}`, 'POST', bookingData);
//
//         if (!result.success) {
//             return {
//                 success: false,
//                 error: result.meta?.message || "Не удалось создать запись"
//             };
//         }
//
//
//         await contextService.clearContext(context.userId);
//
//         logger.info("Запись успешно создана", {
//             booking_id: result.data.id,
//             client_phone: params.client_phone,
//             datetime: datetime
//         });
//
//         const categoryName = await cacheService.getCategoryName(bookingContext.branchId, service.category_id);
//
//         return {
//             success: true,
//             message: `🎉 Запись создана успешно!
//
// 📋 Номер записи: ${result.data.id}
// 📅 Дата и время: ${formatDateForUser(selectedDate)} в ${selectedTime}
// 🏢 Филиал: ${branch.name}
// 📍 Адрес: ${branch.address}
// 👩‍💼 Мастер: ${staff.name}
// 💼 Услуга: ${service.title}
// 👤 Клиент: ${params.client_name}
// 📞 Телефон: ${params.client_phone}
//
// Ждем вас! 😊`,
//             booking_details: {
//                 id: result.data.id,
//                 datetime: datetime,
//                 formatted_datetime: `${formatDateForUser(selectedDate)} в ${selectedTime}`,
//                 branch: {
//                     id: branch.id,
//                     name: branch.name,
//                     address: branch.address
//                 },
//                 service: {
//                     id: service.id,
//                     name: service.title,
//                     category: categoryName
//                 },
//                 staff: {
//                     id: staff.id,
//                     name: staff.name
//                 },
//                 client: {
//                     name: params.client_name,
//                     phone: params.client_phone
//                 }
//             },
//             completed: true
//         };
//
//     } catch (error) {
//         logger.error("Ошибка создания записи", error as Error);
//         return {
//             success: false,
//             error: "Не удалось создать запись. Попробуйте позже или обратитесь к администратору."
//         };
//     }
// }
//
//
// function formatDateForUser(date: Date): string {
//     const options: Intl.DateTimeFormatOptions = {
//         weekday: 'long',
//         day: 'numeric',
//         month: 'long'
//     };
//     return date.toLocaleDateString('ru-RU', options);
// }
//
// function formatTimeForUser(time: string): string {
//     return time.slice(0, 5);
// }
//
// function normalizePhoneNumber(phone: string): string {
//     const digitsOnly = phone.replace(/\D/g, '');
//
//     if (digitsOnly.length === 11 && digitsOnly.startsWith('8')) {
//         return '+7' + digitsOnly.substring(1);
//     } else if (digitsOnly.length === 11 && digitsOnly.startsWith('7')) {
//         return '+' + digitsOnly;
//     } else if (digitsOnly.length === 10) {
//         return '+7' + digitsOnly;
//     }
//
//     return phone;
// }
//
//
// interface ClientBooking {
//     id: number;
//     company_id: number;
//     staff_id: number;
//     datetime: string;
//     date: string;
//     services: Array<{
//         id: number;
//         title: string;
//         cost: number;
//     }>;
//     staff: {
//         id: number;
//         name: string;
//         specialization: string;
//     };
//     client: {
//         id: number;
//         name: string;
//         phone: string;
//     };
//     seance_length: number;
//     confirmed: number;
//     deleted: boolean;
// }
//
// interface YClientsClient {
//     id: number;
//     name: string;
//     phone: string;
//     email: string;
// }
//
// export const fetchClientBookingsRaw = async (clientPhone: string, dateFrom?: string, dateTo?: string): Promise<{
//     success: true;
//     bookings: ClientBooking[];
// } | {
//     success: false;
//     error: string;
// }> => {
//     const logger = LoggerFactory.create("fetchClientBookingsRaw");
//     const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//
//     const normalizedPhone = normalizePhoneNumber(clientPhone);
//     const phoneForSearch = normalizedPhone.replace('+7', '7').replace('+', '');
//
//     const branches = [490462, 490480, 307277, 1081321];
//     const foundClients: { client: YClientsClient; branchId: number }[] = [];
//
//     for (const branchId of branches) {
//         try {
//             const clientSearchResult = await yclientsAPI.makeRequest(
//                 `/clients/${branchId}?phone=${phoneForSearch}&count=10&page=1`
//             );
//
//             if (clientSearchResult.success && clientSearchResult.data?.length > 0) {
//                 clientSearchResult.data.forEach((client: YClientsClient) => {
//                     foundClients.push({ client, branchId });
//                 });
//             }
//         } catch (error) {
//             logger.warn(`Ошибка поиска в филиале ${branchId}`, error as Error);
//         }
//     }
//
//     if (foundClients.length === 0) {
//         return {
//             success: false,
//             error: `По номеру ${clientPhone} записи не найдены. Возможно, Вы еще не записывались к нам или указали неверный номер.`
//         };
//     }
//
//     const allBookings: ClientBooking[] = [];
//
//     for (const { client, branchId } of foundClients) {
//         let url = `/records/${branchId}?client_id=${client.id}`;
//         if (dateFrom) url += `&start_date=${dateFrom}`;
//         if (dateTo) url += `&end_date=${dateTo}`;
//
//         try {
//             const res = await yclientsAPI.makeRequest(url);
//             if (res.success && res.data?.length > 0) {
//                 allBookings.push(...res.data);
//             }
//         } catch (e) {
//             logger.warn(`Ошибка получения записей клиента ${client.id} в филиале ${branchId}`, e as Error);
//         }
//     }
//
//     return {
//         success: true,
//         bookings: allBookings
//     };
// };
//
// export const get_client_bookings = async (context: EnhancedState, params: {
//     client_phone: string;
//     date_from?: string;
//     date_to?: string;
// }) => {
//     const logger = LoggerFactory.create("get_client_bookings");
//
//     try {
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//
//         const fetchResult = await fetchClientBookingsRaw(params.client_phone, params.date_from, params.date_to);
//
//         if (!fetchResult.success) {
//             return {
//                 success: false,
//                 error: fetchResult.error
//             };
//         }
//
//         const bookings = fetchResult.bookings;
//
//         if (bookings.length === 0) {
//             return {
//                 success: true,
//                 message: `У Вас пока нет записей${params.date_from ? ' в указанном периоде' : ''}.`,
//                 bookings: []
//             };
//         }
//
//         const formattedBookings = await Promise.all(
//             bookings.map(async (booking) => {
//                 const bookingDate = new Date(booking.datetime);
//                 const branch = await cacheService.getBranchById(booking.company_id);
//
//                 return {
//                     id: booking.id,
//                     branch_id: booking.company_id,
//                     branch_name: branch?.name,
//                     date: formatDateForUser(bookingDate),
//                     time: formatTimeForUser(booking.datetime.split('T')[1]),
//                     master_name: booking.staff.name,
//                     master_id: booking.staff.id,
//                     services: booking.services.map(service => ({
//                         id: service.id,
//                         title: service.title,
//                         cost: service.cost
//                     })),
//                     total_cost: booking.services.reduce((sum, s) => sum + s.cost, 0),
//                     duration: Math.floor(booking.seance_length / 60),
//                 };
//             })
//         );
//
//         let message = `Вот Ваши записи:\n\n`;
//
//         formattedBookings.forEach((booking, index) => {
//             const services = booking.services.map(s => s.title).join(', ');
//             message += `${index + 1}. ${booking.date} в ${booking.time}\n`;
//             message += `   ${services}\n`;
//             message += `   Мастер: ${booking.master_name}\n`;
//             message += `   Филиал: ${booking.branch_name}\n\n`;
//         });
//
//         return {
//             success: true,
//             message,
//         };
//
//     } catch (error) {
//         logger.error("Ошибка получения записей клиента", error as Error);
//         return {
//             success: false,
//             error: "Не удалось найти записи. Попробуйте позже или обратитесь к администратору."
//         };
//     }
// };
//
// export const selectBookingIdFromInput = async (
//     userInput: string | null,
//     bookings: {
//         id: number;
//         branch_name?: string;
//         date: string;
//         time: string;
//         master_name: string;
//         services: { id: number; title: string; cost: number }[];
//     }[],
//     context: EnhancedState
// ): Promise<number | null> => {
//     if (!userInput) return null;
//
//     const selectionParser = DIContainer.get<SelectionParserService>(SelectionParserService);
//
//     const bookingsForParsing = bookings.map((booking) => ({
//         id: booking.id,
//         title: booking.services.map(s => s.title).join(', '),
//         description: `TIME: ${booking.date} в ${booking.time}\nМастер: ${booking.master_name}\nФилиал: ${booking.branch_name}`
//     }));
//
//     const conversationContext: ConversationContext = {
//         lastBotMessage: context.messages.findLast(it => it.getType() === "human")?.content?.toString() || "",
//         lastUserMessage: userInput.toString(),
//         messageHistory: context.messages.slice(-6),
//     };
//
//     const parseResult = await selectionParser.parseServiceSelection(
//         userInput.toString(),
//         bookingsForParsing,
//         conversationContext
//     );
//
//     return parseResult.success && parseResult.selectedId
//         ? parseResult.selectedId
//         : null;
// };
//
// export const cancel_booking = async (context: EnhancedState, params: {
//     booking_id: number;
//     client_phone: string;
//     reason?: string;
// }) => {
//     const logger = LoggerFactory.create("cancel_booking");
//
//     try {
//         const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//         const userInput = context?.currentHumanMessage?.content;
//
//         // Сначала получаем информацию о записи для валидации
//         const clientBookingsResult = await fetchClientBookingsRaw(params.client_phone);
//
//         if (!clientBookingsResult.success || !clientBookingsResult.bookings) {
//             return {
//                 success: false,
//                 error: "Не удалось найти Ваши записи для отмены"
//             };
//         }
//
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const formattedBookings = await Promise.all(
//             clientBookingsResult.bookings.map(async (booking) => {
//                 const bookingDate = new Date(booking.datetime);
//                 const branch = await cacheService.getBranchById(booking.company_id);
//
//                 return {
//                     id: booking.id,
//                     branch_id: booking.company_id,
//                     branch_name: branch?.name,
//                     date: formatDateForUser(bookingDate),
//                     time: formatTimeForUser(booking.datetime.split('T')[1]),
//                     master_name: booking.staff.name,
//                     master_id: booking.staff.id,
//                     services: booking.services.map(service => ({
//                         id: service.id,
//                         title: service.title,
//                         cost: service.cost
//                     })),
//                     duration: Math.floor(booking.seance_length / 60),
//                     clientId: booking.client.id,
//                 };
//             })
//         );
//
//
//         let selectedCanselBookingId: number | null = await selectBookingIdFromInput(
//             userInput,
//             formattedBookings,
//             context
//         );
//
//         if (!selectedCanselBookingId) {
//             selectedCanselBookingId = params.booking_id;
//         }
//
//         const bookingToCancel = formattedBookings.find(
//             booking => booking.id === selectedCanselBookingId
//         );
//
//
//         if(!bookingToCancel) {
//             return {
//                 success: false,
//                 error: "Не удалось найти выбранную запись"
//             };
//         }
//
//         const cancelResult = await yclientsAPI.makeRequest(
//             `/record/${bookingToCancel.branch_id}/${selectedCanselBookingId}?client_id=${bookingToCancel.clientId}`,
//             'DELETE'
//         );
//
//         if (!cancelResult.success) {
//             return {
//                 success: false,
//                 error: cancelResult.meta?.message || "Не удалось отменить запись. Обратитесь к администратору."
//             };
//         }
//
//         logger.info("Запись отменена", {
//             booking_id: params.booking_id,
//             client_phone: params.client_phone,
//             reason: params.reason
//         });
//
//         const services = bookingToCancel.services.map(s => s.title).join(', ');
//
//         return {
//             success: true,
//             message: "✅ Запись отменена успешно!"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка отмены записи", error as Error);
//         return {
//             success: false,
//             error: "Не удалось отменить запись. Обратитесь к администратору."
//         };
//     }
// };
//
//
// export const update_booking = async (context: EnhancedState, params: {
//     booking_id: number;
//     client_phone: string;
//     new_datetime: string;
//     comment?: string;
// }) => {
//     const logger = LoggerFactory.create("update_booking");
//
//     try {
//         const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//         const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);
//
//         // Получаем сырые данные о записях клиента
//         const clientBookingsResult = await fetchClientBookingsRaw(params.client_phone);
//         const userInput = context?.currentHumanMessage?.content;
//
//         if (!clientBookingsResult.success || !clientBookingsResult.bookings) {
//             return {
//                 success: false,
//                 error: "Не удалось найти Ваши записи"
//             };
//         }
//
//         // Форматируем записи для работы
//         const formattedBookings = await Promise.all(
//             clientBookingsResult.bookings.map(async (booking) => {
//                 const bookingDate = new Date(booking.datetime);
//                 const branch = await cacheService.getBranchById(booking.company_id);
//
//                 return {
//                     id: booking.id,
//                     branch_id: booking.company_id,
//                     branch_name: branch?.name || 'Неизвестный филиал',
//                     date: formatDateForUser(bookingDate),
//                     time: formatTimeForUser(booking.datetime.split('T')[1]),
//                     datetime: booking.datetime,
//                     master_name: booking.staff.name,
//                     master_id: booking.staff.id,
//                     services: booking.services.map(service => ({
//                         id: service.id,
//                         title: service.title,
//                         cost: service.cost
//                     })),
//                     total_cost: booking.services.reduce((sum, service) => sum + service.cost, 0),
//                     duration: Math.floor(booking.seance_length / 60),
//                     seance_length: booking.seance_length,
//                     clientId: booking.client.id,
//                     client_name: booking.client.name,
//                     is_past: bookingDate < new Date(),
//                     can_reschedule: bookingDate > new Date(Date.now() + 24 * 60 * 60 * 1000)
//                 };
//             })
//         );
//
//         // Определяем ID записи для обновления с помощью ИИ-парсинга
//         let selectedBookingId: number | null = null;
//
//         if (userInput) {
//             selectedBookingId = await selectBookingIdFromInput(
//                 userInput,
//                 formattedBookings,
//                 context
//             );
//         }
//
//         if (!selectedBookingId) {
//             selectedBookingId = params.booking_id
//         }
//
//         const currentBooking = formattedBookings.find(
//             booking => booking.id === selectedBookingId
//         );
//
//         if (!currentBooking) {
//             return {
//                 success: false,
//                 error: "Запись не найдена"
//             };
//         }
//
//         if (currentBooking.is_past) {
//             return {
//                 success: false,
//                 error: "Нельзя изменить прошедшую запись"
//             };
//         }
//
//         const parsedResult = await dateParser.parseDateAndTime(
//             params.new_datetime,
//             currentBooking.datetime
//         );
//
//         logger.debug("Результат парсинга даты и времени:", parsedResult);
//
//         if (!parsedResult.success || !parsedResult.datetime) {
//             return {
//                 success: false,
//                 error: parsedResult.error || "Не удалось понять новое время для переноса. Попробуйте формат: 'завтра в 15:30' или '15:30'"
//             };
//         }
//
//         const finalDateTime = parsedResult.datetime;
//
//         if (!finalDateTime) {
//             return {
//                 success: false,
//                 error: "Не указано новое время для переноса"
//             };
//         }
//
//         const updateData = {
//             staff_id: currentBooking.master_id, // Мастер остается тот же
//             datetime: finalDateTime,
//             client: {
//                 phone: params.client_phone.replace('+', ''),
//                 name: currentBooking.client_name
//             },
//             services: currentBooking.services.map(service => ({
//                 id: service.id
//             })),
//             seance_length: currentBooking.seance_length
//         };
//
//
//         const updateResult = await yclientsAPI.makeRequest(
//             `/record/${currentBooking.branch_id}/${selectedBookingId}?client_id=${currentBooking.clientId}`,
//             'PUT',
//             updateData
//         );
//
//         if (!updateResult.success) {
//             return {
//                 success: false,
//                 error: updateResult.meta?.message || "Не удалось перенести запись. Возможно, выбранное время уже занято."
//             };
//         }
//
//         logger.info("Запись перенесена", {
//             booking_id: selectedBookingId,
//             old_datetime: currentBooking.datetime,
//             new_datetime: finalDateTime,
//             master_id: currentBooking.master_id
//         });
//
//         const services = currentBooking.services.map(s => s.title).join(', ');
//         const newDate = formatDateForUser(new Date(finalDateTime));
//         const newTime = formatTimeForUser(finalDateTime.split('T')[1]);
//
//         // Создаем понятное сообщение об изменениях
//         let changeMessage = '';
//         if (newDate === currentBooking.date) {
//             changeMessage = `⏰ Время изменено: ${currentBooking.time} → ${newTime}`;
//         } else {
//             changeMessage = `📅 Дата и время изменены: ${currentBooking.date} ${currentBooking.time} → ${newDate} ${newTime}`;
//         }
//
//         return {
//             success: true,
//             message: `✅ Запись успешно перенесена!
//
// ${changeMessage}
//
// 📋 Обновленная запись:
// 📅 ${newDate} в ${newTime}
// 💼 ${services}
// 👩‍💼 Мастер: ${currentBooking.master_name}
// 🏢 Филиал: ${currentBooking.branch_name}
// 💰 Стоимость: ${currentBooking.total_cost}₽
//
// Ждем Вас! 😊`,
//             updated_booking: {
//                 id: selectedBookingId,
//                 old_date: currentBooking.date,
//                 old_time: currentBooking.time,
//                 new_date: newDate,
//                 new_time: newTime,
//                 master_name: currentBooking.master_name,
//                 services: currentBooking.services,
//                 branch_name: currentBooking.branch_name
//             }
//         };
//
//     } catch (error) {
//         logger.error("Ошибка переноса записи", error as Error);
//         return {
//             success: false,
//             error: "Не удалось перенести запись. Обратитесь к администратору."
//         };
//     }
// };
//
// function extractTimeFromInput(userInput: string): string | undefined {
//     const timePatterns = [
//         /\b(\d{1,2}):(\d{2})\b/,     // 14:30, 9:15
//         /\b(\d{1,2})\.(\d{2})\b/,    // 14.30, 9.15
//         /\b(\d{1,2})\s*:\s*(\d{2})\b/, // 14 : 30
//         /в\s*(\d{1,2}):(\d{2})/,     // в 14:30
//         /на\s*(\d{1,2}):(\d{2})/,    // на 14:30
//     ];
//
//     for (const pattern of timePatterns) {
//         const match = userInput.match(pattern);
//         if (match) {
//             const hours = parseInt(match[1]);
//             const minutes = parseInt(match[2]);
//
//             if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
//                 return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
//             }
//         }
//     }
//
//     return undefined;
// }
//
// export const get_available_times_for_reschedule = async (context: EnhancedState, params: {
//     booking_id: number;
//     client_phone: string;
//     new_date_input: string;
//     keep_master: boolean;
// }) => {
//     const logger = LoggerFactory.create("get_smart_available_times_for_reschedule");
//
//     try {
//         const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);
//
//         // Получаем информацию о текущей записи
//         const clientBookingsResult = await fetchClientBookingsRaw(params.client_phone);
//         const userInput = context?.currentHumanMessage?.content;
//
//         if (!clientBookingsResult.success || !clientBookingsResult.bookings) {
//             return {
//                 success: false,
//                 error: "Не удалось найти Ваши записи"
//             };
//         }
//
//         const formattedBookings = await Promise.all(
//             clientBookingsResult.bookings.map(async (booking) => {
//                 const bookingDate = new Date(booking.datetime);
//                 const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//                 const branch = await cacheService.getBranchById(booking.company_id);
//
//                 return {
//                     id: booking.id,
//                     branch_id: booking.company_id,
//                     branch_name: branch?.name,
//                     date: formatDateForUser(bookingDate),
//                     time: formatTimeForUser(booking.datetime.split('T')[1]),
//                     datetime: booking.datetime,
//                     master_name: booking.staff.name,
//                     master_id: booking.staff.id,
//                     services: booking.services.map(service => ({
//                         id: service.id,
//                         title: service.title,
//                         cost: service.cost
//                     })),
//                     duration: Math.floor(booking.seance_length / 60),
//                     seance_length: booking.seance_length,
//                     clientId: booking.client.id,
//                 };
//             })
//         );
//
//         let selectedBookingId: number | null = await selectBookingIdFromInput(
//             userInput,
//             formattedBookings,
//             context
//         );
//
//         if (!selectedBookingId) {
//             selectedBookingId = params.booking_id;
//         }
//
//         const currentBooking = formattedBookings.find(
//             booking => booking.id === selectedBookingId
//         );
//
//         if (!currentBooking) {
//             return {
//                 success: false,
//                 error: "Запись не найдена"
//             };
//         }
//
//         const parsedDateResult = await dateParser.parseDate(params.new_date_input);
//
//         if (!parsedDateResult.success || !parsedDateResult.date) {
//             return {
//                 success: false,
//                 error: `Не удалось понять дату "${params.new_date_input}". Попробуйте: "завтра", "понедельник" или "25 июня"`
//             };
//         }
//
//         const newDate = parsedDateResult.date;
//         const today = new Date();
//         today.setHours(3, 0, 0, 0);
//
//         if (newDate < today) {
//             return {
//                 success: false,
//                 error: "Нельзя перенести на прошедшую дату"
//             };
//         }
//
//         const targetDate = newDate.toISOString().split('T')[0];
//
//         // Определяем мастеров для анализа
//         let staffIds: number[] = [];
//         if (params.keep_master !== false) {
//             staffIds = [currentBooking.master_id];
//         } else {
//             const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//             const allStaff = await cacheService.getStaffForService(
//                 currentBooking.branch_id,
//                 currentBooking.services[0].id
//             );
//             staffIds = allStaff.map(staff => staff.id);
//         }
//
//         // Используем продвинутый анализатор
//         const analyzer = new AdvancedRescheduleAnalyzer();
//         const allAvailableSlots: Array<{
//             staff_id: number;
//             staff_name: string;
//             time: string;
//             formatted: string;
//             source: string;
//             explanation?: string;
//         }> = [];
//
//         let mainMessage: string | null = null; // Для хранения основного сообщения
//
//         for (const staffId of staffIds) {
//             const result = await analyzer.getAvailableTimesWithSimulation({
//                 currentBooking,
//                 targetDate,
//                 staffId,
//                 serviceDuration: currentBooking.duration,
//                 requestedTime: userInput ? extractTimeFromInput(userInput) : undefined
//             });
//
//             if (result.success && result.availableSlots.length > 0) {
//                 const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//                 const staff = await cacheService.getStaffById(
//                     currentBooking.branch_id,
//                     currentBooking.services[0].id,
//                     staffId
//                 );
//
//                 if (staff) {
//                     const staffSlots = result.availableSlots.map(slot => ({
//                         staff_id: staffId,
//                         staff_name: staff.name,
//                         ...slot
//                     }));
//
//                     allAvailableSlots.push(...staffSlots);
//
//                     // Используем готовое сообщение из анализатора
//                     if (!mainMessage) {
//                         mainMessage = result.userFriendlyMessage;
//                     }
//                 }
//             } else if (result.success && !mainMessage) {
//                 // Сохраняем сообщение об отсутствии слотов
//                 mainMessage = result.userFriendlyMessage;
//             }
//         }
//
//         // Если не нашли слотов ни у одного мастера
//         if (allAvailableSlots.length === 0) {
//             const masterText = params.keep_master !== false ?
//                 `у мастера ${currentBooking.master_name}` :
//                 'ни у одного мастера';
//
//             return {
//                 success: true,
//                 message: mainMessage || `На ${formatDateForUser(newDate)} нет свободного времени ${masterText}. Попробуйте другую дату или мастера.`,
//                 no_slots: true,
//                 requested_date: formatDateForUser(newDate),
//                 can_reschedule: false
//             };
//         }
//
//         return {
//             success: true,
//             message: "Перенос возможен",
//             next_step: "update_booking"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка умного поиска времени для переноса", error as Error);
//         return {
//             success: false,
//             error: "Не удалось найти доступное время. Попробуйте позже."
//         };
//     }
// };
//
//
//
//
// // Получение доступных мастеров для переноса записи
// // export const get_available_masters_for_reschedule = async (context: EnhancedState, params: {
// //     booking_id: number;
// //     client_phone: string;
// //     keep_datetime?: boolean;
// // }) =>
// // {
// //     const logger = LoggerFactory.create("get_available_masters_for_reschedule");
// //
// //     try {
// //         const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
// //         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
// //
// //         // Получаем информацию о текущей записи
// //         const clientBookingsResult = await get_client_bookings(context, {
// //             client_phone: params.client_phone
// //         });
// //
// //         if (!clientBookingsResult.success || !clientBookingsResult.bookings) {
// //             return {
// //                 success: false,
// //                 error: "Не удалось найти Ваши записи"
// //             };
// //         }
// //
// //         const currentBooking = clientBookingsResult.bookings.find(
// //             booking => booking.id === params.booking_id
// //         );
// //
// //         if (!currentBooking) {
// //             return {
// //                 success: false,
// //                 error: "Запись не найдена"
// //             };
// //         }
// //
// //         if (!currentBooking.can_reschedule) {
// //             return {
// //                 success: false,
// //                 error: "Запись нельзя перенести (слишком поздно)"
// //             };
// //         }
// //
// //         // Получаем всех мастеров для данной услуги
// //         const allStaff = await cacheService.getStaffForService(
// //             currentBooking.branch_id,
// //             currentBooking.services[0].id
// //         );
// //
// //         // Исключаем текущего мастера
// //         const otherStaff = allStaff.filter(staff => staff.id !== currentBooking.master_id);
// //
// //         if (otherStaff.length === 0) {
// //             return {
// //                 success: false,
// //                 error: "К сожалению, эту услугу выполняет только один мастер. Можно изменить только время записи."
// //             };
// //         }
// //
// //         let availableMasters: Array<{
// //             id: number;
// //             name: string;
// //             price: string;
// //             has_slots?: boolean;
// //             available_times?: string[];
// //         }> = [];
// //
// //         if (params.keep_datetime !== false) {
// //             // Проверяем доступность в то же время
// //             const currentDateTime = new Date(currentBooking.datetime);
// //             const targetDate = currentDateTime.toISOString().split('T')[0];
// //             const targetTime = currentDateTime.toTimeString().slice(0, 5);
// //
// //             for (const staff of otherStaff) {
// //                 try {
// //                     const endpoint = `/book_times/${currentBooking.branch_id}/${staff.id}/${targetDate}`;
// //                     const queryParams = new URLSearchParams();
// //                     queryParams.append('service_ids[]', currentBooking.services[0].id.toString());
// //
// //                     const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);
// //
// //                     const hasTargetTime = result.success &&
// //                         result.data &&
// //                         result.data.some((slot: any) =>
// //                             slot.time === targetTime + ':00' && slot.available !== false
// //                         );
// //
// //                     availableMasters.push({
// //                         id: staff.id,
// //                         name: staff.name,
// //                         price: staff.price ? `${staff.price.min || staff.price.max}₽` : 'по запросу',
// //                         has_slots: hasTargetTime
// //                     });
// //                 } catch (error) {
// //                     logger.warn(`Ошибка проверки доступности мастера ${staff.id}`, error as Error);
// //                     availableMasters.push({
// //                         id: staff.id,
// //                         name: staff.name,
// //                         price: staff.price ? `${staff.price.min || staff.price.max}₽` : 'по запросу',
// //                         has_slots: false
// //                     });
// //                 }
// //             }
// //         } else {
// //             // Просто показываем всех доступных мастеров
// //             availableMasters = otherStaff.map(staff => ({
// //                 id: staff.id,
// //                 name: staff.name,
// //                 price: staff.price ? `${staff.price.min || staff.price.max}₽` : 'по запросу'
// //             }));
// //         }
// //
// //         let message = `Доступные мастера для Вашей услуги:\n\n`;
// //         message += `**Текущий мастер:** ${currentBooking.master_name}\n\n`;
// //         message += `**Другие мастера:**\n`;
// //
// //         availableMasters.forEach((master, index) => {
// //             message += `${index + 1}. 👩‍💼 ${master.name}\n`;
// //             message += `   💰 Цена: ${master.price}\n`;
// //
// //             if (params.keep_datetime !== false) {
// //                 const timeText = formatTimeForUser(currentBooking.datetime.split('T')[1]);
// //                 if (master.has_slots) {
// //                     message += `   ✅ Свободен в ${timeText}\n`;
// //                 } else {
// //                     message += `   ❌ Занят в ${timeText}\n`;
// //                 }
// //             }
// //
// //             message += `\n`;
// //         });
// //
// //         if (params.keep_datetime !== false) {
// //             const availableAtSameTime = availableMasters.filter(m => m.has_slots);
// //             if (availableAtSameTime.length === 0) {
// //                 message += `\n⚠️ К сожалению, в это же время никто не свободен. Выберите мастера и мы найдем свободное время.`;
// //             }
// //         }
// //
// //         return {
// //             success: true,
// //             message,
// //             available_masters: availableMasters,
// //             current_booking: currentBooking,
// //             can_keep_time: params.keep_datetime !== false,
// //             next_step: "update_booking"
// //         };
// //
// //     } catch (error) {
// //         logger.error("Ошибка поиска мастеров для переноса", error as Error);
// //         return {
// //             success: false,
// //             error: "Не удалось найти доступных мастеров. Попробуйте позже."
// //         };
// //     }
// // };
//
//
//
// // Функция соединения с оператором
//
//
//
// // Функция инициализации сервисов
// export function initializeCascadingServices(
//     cacheService: JsonCacheService,
//     contextService: BookingContextService,
//     yclientsAPI: YClientsAPI,
//     selectionParser: SelectionParserService,
//     aIDateParserService: AIDateParserService,
// ) {
//     DIContainer.register(SelectionParserService, selectionParser);
//     DIContainer.register(JsonCacheService, cacheService);
//     DIContainer.register(BookingContextService, contextService);
//     DIContainer.register(YClientsAPI, yclientsAPI);
//     DIContainer.register(AIDateParserService, aIDateParserService);
// }
//
// import {EnhancedState} from "@/modules/lang-graph/GraphController";
// import {LoggerFactory} from "@/modules/logger/LoggerFactory";
//
// export const connect_operator = async (context: EnhancedState, params: {
//     reason: string;
//     urgency?: 'low' | 'medium' | 'high';
//     client_phone?: string;
// }) =>
// {
//     const logger = LoggerFactory.create("connect_operator");
//
//     try {
//         const urgencyTexts = {
//             low: 'Обычный запрос',
//             medium: 'Средней важности',
//             high: 'Срочный вопрос'
//         };
//
//         const urgencyLevel = params.urgency || 'medium';
//
//         logger.info("Запрос на соединение с оператором", {
//             reason: params.reason,
//             urgency: urgencyLevel,
//             client_phone: params.client_phone
//         });
//
//         // В реальной системе здесь должна быть логика создания тикета
//         // и уведомления управляющей
//
//         let message = `🔔 Ваш запрос передан управляющей!\n\n`;
//         message += `📋 **Причина обращения:** ${params.reason}\n`;
//         message += `⚡ **Приоритет:** ${urgencyTexts[urgencyLevel]}\n`;
//
//         if (params.client_phone) {
//             message += `📞 **Контактный телефон:** ${params.client_phone}\n`;
//         }
//
//         message += `\n⏱️ **Время ожидания:** до 15 минут\n`;
//         message += `💬 Управляющая свяжется с Вами в этом чате или по телефону.\n\n`;
//
//         if (urgencyLevel === 'high') {
//             message += `🚨 Из-за высокого приоритета Ваш запрос будет обработан в первую очередь.`;
//         } else {
//             message += `📝 А пока Вы ждете, можете продолжить пользоваться ботом для записи или просмотра услуг.`;
//         }
//
//         return {
//             success: true,
//             message,
//             operator_request: {
//                 reason: params.reason,
//                 urgency: urgencyLevel,
//                 client_phone: params.client_phone,
//                 timestamp: new Date().toISOString(),
//                 status: 'pending'
//             }
//         };
//
//     } catch (error) {
//         logger.error("Ошибка соединения с оператором", error as Error);
//         return {
//             success: false,
//             error: "Не удалось передать запрос управляющей. Попробуйте позвонить напрямую: +7 (999) 123-45-67"
//         };
//     }
// };