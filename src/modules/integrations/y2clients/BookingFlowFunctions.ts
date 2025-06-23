// CascadingBookingFlow.ts - каскадный флоу записи
import { traceable } from "langsmith/traceable";
import { EnhancedState } from "@/modules/lang-graph/GraphController";
import { Logger } from "@/modules/logger/Logger";
import { LoggerFactory } from "@/modules/logger/LoggerFactory";
import {JsonCacheService} from "@/modules/integrations/y2clients/sync-data/YClientsCacheService";
import {BookingContextService} from "@/modules/db/services/booking/BookingContextService";
import {YClientsAPI} from "@/modules/integrations/y2clients/YClientsAPI";
import {SelectionParserService} from "@/modules/integrations/SelectionParserService";



export const select_branch = async (context: EnhancedState, params: {
        branch_id: number;
    }) => {
        const logger = LoggerFactory.create("select_branch");

        try {
            const cacheService = Container.get<JsonCacheService>(JsonCacheService);
            const contextService = Container.get<BookingContextService>(BookingContextService);


            const branch = await cacheService.getBranchById(params.branch_id);
            if (!branch) {
                return {
                    success: false,
                    error: "Филиал не найден."
                };
            }

            await contextService.updateContext(context.userId, {
                branchId: params.branch_id,
                stage: 'selecting_category'
            });

            const categories = await cacheService.getBranchCategories(params.branch_id);

            if (categories.length === 0) {
                return {
                    success: false,
                    error: "В этом филиале нет доступных категорий услуг."
                };
            }

            const categoriesWithCounts = await Promise.all(
                categories.map(async category => {
                    const services = await cacheService.getCategoryServices(params.branch_id, category.id);
                    return {
                        id: category.id,
                        title: category.title,
                        servicesCount: services.length
                    };
                })
            );



            const categoriesString = categoriesWithCounts.filter((it: { servicesCount: number; title: string }) => it.servicesCount > 0 && !it.title.toLowerCase().includes("biglion"))
                .map((c: { id: any; title: any; }) => `• ${c.id} ${c.title}`)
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
    }) => {
        const logger = LoggerFactory.create("select_category");

        try {
            const cacheService = Container.get<JsonCacheService>(JsonCacheService);
            const contextService = Container.get<BookingContextService>(BookingContextService);

            // Получаем текущий контекст
            const bookingContext = await contextService.getContext(context.userId);
            if (!bookingContext?.branchId) {
                return {
                    success: false,
                    error: "Сначала выберите филиал."
                };
            }

            // Получаем услуги категории
            const services = await cacheService.getCategoryServices(
                bookingContext.branchId,
                params.category_id
            );

            if (services.length === 0) {
                return {
                    success: false,
                    error: "В этой категории нет доступных услуг."
                };
            }

            const categoryName = await cacheService.getCategoryName(bookingContext.branchId, params.category_id);

            // Обновляем контекст
            await contextService.updateContext(context.userId, {
                categoryId: params.category_id,
                stage: 'selecting_service'
            });

            // Форматируем услуги с ценами и количеством мастеров
            const formattedServices = services.map(service => {
                const staffPrices = service.staff
                    .map(s => s.price?.min || 0)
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

            return {
                success: true,
                message: `Выбрана категория: ${categoryName}\n\nВыберите услугу:`,
                selected_category: {
                    id: params.category_id,
                    name: categoryName
                },
                services: formattedServices,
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

// ШАГ 3: Выбор услуги → возвращает мастеров
export const select_service =async (context: EnhancedState, params: {
        service_id: number;
    }) => {
        const logger = LoggerFactory.create("select_service");

        try {
            const cacheService = Container.get<JsonCacheService>(JsonCacheService);
            const contextService = Container.get<BookingContextService>(BookingContextService);

            // Получаем текущий контекст
            const bookingContext = await contextService.getContext(context.userId);
            if (!bookingContext?.branchId || !bookingContext?.categoryId) {
                return {
                    success: false,
                    error: "Сначала выберите филиал и категорию."
                };
            }

            // Получаем услугу
            const service = await cacheService.getServiceById(bookingContext.branchId, params.service_id);
            if (!service) {
                return {
                    success: false,
                    error: "Услуга не найдена."
                };
            }

            // Проверяем, что услуга принадлежит выбранной категории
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

            // Обновляем контекст
            await contextService.updateContext(context.userId, {
                serviceId: params.service_id,
                stage: 'selecting_staff'
            });

            // Форматируем мастеров с их ценами для этой услуги
            const formattedStaff = service.staff.map(staff => ({
                id: staff.id,
                name: staff.name,
                price: staff.price ? `${staff.price.min}-${staff.price.max}₽` : null
            }));

            const staffPrices = service.staff
                .map(s => s.price?.min || 0)
                .filter(p => p > 0);
            const minPrice = staffPrices.length > 0 ? Math.min(...staffPrices) : 0;
            const priceRange = minPrice > 0 ? `${minPrice}-${service.price_max}₽` : `до ${service.price_max}₽`;

            return {
                success: true,
                message: `Выбрана услуга: ${service.title}\n💰 Цена: ${priceRange}\n⏰ Длительность: ${service.duration} мин\n\nВыберите мастера:`,
                selected_service: {
                    id: service.id,
                    title: service.title,
                    price: priceRange,
                    duration: service.duration,
                    description: service.comment
                },
                staff: formattedStaff,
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


// ШАГ 4: Выбор мастера → готов к выбору даты
export const select_staff =
    async (context: EnhancedState, params: {
        staff_id: number;
    }) => {
        const logger = LoggerFactory.create("select_staff");

        try {
            const cacheService = Container.get<JsonCacheService>(JsonCacheService);
            const contextService = Container.get<BookingContextService>(BookingContextService);

            // Получаем текущий контекст
            const bookingContext = await contextService.getContext(context.userId);
            if (!bookingContext?.serviceId || !bookingContext?.branchId) {
                return {
                    success: false,
                    error: "Сначала выберите услугу."
                };
            }

            // Проверяем, что мастер доступен для услуги
            const staffForService = await cacheService.getStaffForService(
                bookingContext.branchId,
                bookingContext.serviceId
            );

            const selectedStaff = staffForService.find(staff => staff.id === params.staff_id);
            if (!selectedStaff) {
                return {
                    success: false,
                    error: "Мастер не доступен для выбранной услуги."
                };
            }

            // Обновляем контекст
            await contextService.updateContext(context.userId, {
                staffId: params.staff_id,
                stage: 'ready_for_date'
            });

            return {
                success: true,
                message: `Выбран мастер: ${selectedStaff.name}\n\nТеперь укажите желаемую дату записи.\nНапример: "завтра", "понедельник", "25 июня"`,
                selected_staff: {
                    id: selectedStaff.id,
                    name: selectedStaff.name,
                    price: selectedStaff.price ?
                        `${selectedStaff.price.min}-${selectedStaff.price.max}₽` : null
                },
                ready_for_date: true,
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


// ШАГ 5: Получение доступного времени на дату → возвращает слоты
export const get_available_times =
    async (context: EnhancedState, params: {
        date_input: string; // "завтра", "понедельник", "25 июня", "2025-06-25"
    }) => {
        const logger = LoggerFactory.create("get_available_times");

        try {
            const contextService = Container.get<BookingContextService>(BookingContextService);
            const cacheService = Container.get<JsonCacheService>(JsonCacheService);
            const yclientsAPI = Container.get<YClientsAPI>(YClientsAPI);

            // Получаем контекст записи
            const bookingContext = await contextService.getContext(context.userId);
            if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId || !bookingContext.staffId) {
                return {
                    success: false,
                    error: "Не хватает данных для поиска времени. Начните сначала."
                };
            }

            // Парсим дату
            const parsedDate = parseDateFromText(params.date_input);
            if (!parsedDate) {
                return {
                    success: false,
                    error: "Не удалось понять дату. Попробуйте: 'завтра', 'понедельник' или '25 июня'"
                };
            }

            // Проверяем, что дата не в прошлом
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            if (parsedDate < today) {
                return {
                    success: false,
                    error: "Нельзя записаться на прошедшую дату. Выберите другую дату."
                };
            }

            const targetDate = parsedDate.toISOString().split('T')[0];

            // Получаем данные из кэша для YClients API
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

            // Вызываем YClients API для получения слотов
            const endpoint = `/book_times/${bookingContext.branchId}/${staff.id}/${targetDate}`;
            const queryParams = new URLSearchParams();
            queryParams.append('service_ids[]', service.id.toString());

            const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);

            if (!result.success || !result.data || result.data.length === 0) {
                return {
                    success: false,
                    message: `На ${formatDateForUser(parsedDate)} нет свободного времени. Попробуйте другую дату.`,
                    no_slots: true,
                    requested_date: formatDateForUser(parsedDate)
                };
            }

            // Форматируем доступные слоты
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

            // Сохраняем дату в контексте
            await contextService.updateContext(context.userId, {
                selectedDate: parsedDate,
                stage: 'selecting_time'
            });

            return {
                success: true,
                message: `Доступное время на ${formatDateForUser(parsedDate)}:\n\nВыберите подходящее время:`,
                selected_date: {
                    date: targetDate,
                    formatted: formatDateForUser(parsedDate)
                },
                available_times: availableSlots,
                next_step: "book_appointment"
            };

        } catch (error) {
            logger.error("Ошибка поиска времени", error as Error);
            return {
                success: false,
                error: "Не удалось найти доступное время. Попробуйте позже."
            };
        }
    }


// ШАГ 6: Финальная запись с выбранным временем
export const book_appointment =
    async (context: EnhancedState, params: {
        selected_time: string; // "14:30"
        client_name: string;
        client_phone: string;
        comment?: string;
    }) => {
        const logger = LoggerFactory.create("book_appointment");

        try {
            const contextService = Container.get<BookingContextService>(BookingContextService);
            const cacheService = Container.get<JsonCacheService>(JsonCacheService);
            const yclientsAPI = Container.get<YClientsAPI>(YClientsAPI);

            // Получаем полный контекст записи
            const bookingContext = await contextService.getContext(context.userId);
            if (!bookingContext || !bookingContext.branchId || !bookingContext.serviceId ||
                !bookingContext.staffId || !bookingContext.selectedDate) {
                return {
                    success: false,
                    error: "Не хватает данных для записи. Начните процесс заново."
                };
            }

            // Получаем данные из кэша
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

            // Формируем datetime для YClients
            const datetime = `${bookingContext.selectedDate.toISOString().split('T')[0]}T${params.selected_time}:00+03:00`;

            // Создаем запись через YClients API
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

            // Очищаем контекст после успешной записи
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
📅 Дата и время: ${formatDateForUser(bookingContext.selectedDate)} в ${params.selected_time}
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
                    formatted_datetime: `${formatDateForUser(bookingContext.selectedDate)} в ${params.selected_time}`,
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
export const get_booking_status =
    async (context: EnhancedState) => {
        const logger = LoggerFactory.create("get_booking_status");

        try {
            const contextService = Container.get<BookingContextService>(BookingContextService);
            const cacheService = Container.get<JsonCacheService>(JsonCacheService);

            const bookingContext = await contextService.getContext(context.userId);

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
export const clear_booking =
    async (context: EnhancedState) => {
        const logger = LoggerFactory.create("clear_booking");

        try {
            const contextService = Container.get<BookingContextService>(BookingContextService);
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


// Вспомогательные функции (те же)
function parseDateFromText(input: string): Date | null {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const normalizedInput = input.toLowerCase().trim();

    // Проверяем формат YYYY-MM-DD
    const isoDateMatch = input.match(/^\d{4}-\d{2}-\d{2}$/);
    if (isoDateMatch) {
        return new Date(input + 'T00:00:00');
    }

    if (normalizedInput.includes('сегодня')) return today;

    if (normalizedInput.includes('завтра')) {
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        return tomorrow;
    }

    if (normalizedInput.includes('послезавтра')) {
        const dayAfterTomorrow = new Date(today);
        dayAfterTomorrow.setDate(today.getDate() + 2);
        return dayAfterTomorrow;
    }

    // Дни недели
    const weekDays = {
        'понедельник': 1, 'вторник': 2, 'среда': 3, 'четверг': 4,
        'пятница': 5, 'суббота': 6, 'воскресенье': 0
    };

    for (const [dayName, dayNumber] of Object.entries(weekDays)) {
        if (normalizedInput.includes(dayName)) {
            const targetDate = new Date(today);
            const currentDay = today.getDay();
            let daysToAdd = dayNumber - currentDay;

            if (daysToAdd <= 0) {
                daysToAdd += 7;
            }

            targetDate.setDate(today.getDate() + daysToAdd);
            return targetDate;
        }
    }

    // Месяцы
    const months = {
        'января': 0, 'февраля': 1, 'марта': 2, 'апреля': 3,
        'мая': 4, 'июня': 5, 'июля': 6, 'августа': 7,
        'сентября': 8, 'октября': 9, 'ноября': 10, 'декабря': 11
    };

    const monthMatch = normalizedInput.match(/(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)/);
    if (monthMatch) {
        const day = parseInt(monthMatch[1]);
        const monthIndex = months[monthMatch[2] as keyof typeof months];
        return new Date(today.getFullYear(), monthIndex, day);
    }

    return null;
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

// DI контейнер
class Container {
    private static services = new Map();

    static register<T>(token: any, service: T) {
        this.services.set(token, service);
    }

    static get<T>(token: any): T {
        return this.services.get(token);
    }
}

// Функция инициализации сервисов
export function initializeCascadingServices(
    cacheService: JsonCacheService,
    contextService: BookingContextService,
    yclientsAPI: YClientsAPI,
    selectionParser: SelectionParserService,
) {
    Container.register(SelectionParserService, selectionParser);
    Container.register(JsonCacheService, cacheService);
    Container.register(BookingContextService, contextService);
    Container.register(YClientsAPI, yclientsAPI);
}