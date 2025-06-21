import { traceable } from "langsmith/traceable";
import { EnhancedState } from "@/modules/lang-graph/GraphController";
import { Logger } from "@/modules/logger/Logger";
import { LoggerFactory } from "@/modules/logger/LoggerFactory";
import {IYClientsConfig} from "@/modules/integrations/y2clients/interfaces/IYClientsConfig";
import {EnvConfigManager} from "@/modules/config/EnvConfigManager";

// YClients API Client
export class YClientsAPI {
    private logger: Logger;
    private apiUrl: string;
    private bearerToken: string;
    private userToken: string;

    constructor(config: IYClientsConfig) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.apiUrl = config.apiUrl
        this.bearerToken = config.bearerToken
        this.userToken = config.userToken
    }

    private getHeaders(): Record<string, string> {
        return {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Bearer ${this.bearerToken}, User ${this.userToken}`
        };
    }

    async makeRequest(endpoint: string, method: string = 'GET', data?: any): Promise<any> {
        try {
            const url = `${this.apiUrl}${endpoint}`;
            const options: RequestInit = {
                method,
                headers: this.getHeaders(),
                ...(data && { body: JSON.stringify(data) })
            };

            this.logger.debug(`YClients API запрос: ${method} ${url}`, { data });

            const response = await fetch(url, options);
            const result = await response.json();

            if (!response.ok) {
                this.logger.error(`YClients API ошибка: ${response.status}`, result);
                throw new Error(`YClients API error: ${result.meta?.message || response.statusText}`);
            }

            this.logger.debug(`YClients API ответ: ${method} ${url}`, { result });
            return result;

        } catch (error) {
            this.logger.error("Ошибка запроса к YClients API", error as Error);
            throw error;
        }
    }
}

const envConfigManager = new EnvConfigManager()
const yclientsAPI = new YClientsAPI(envConfigManager.getYClientsConfig());

export const get_available_slots = traceable(
    async (context: EnhancedState, params: {
        branch_id: number;
        service_ids: number[];
        date_from: string;
        date_to: string;
        master_id?: number;
    }) => {
        const logger = LoggerFactory.create("get_available_slots");
        logger.debug("Поиск доступных слотов", params);

        try {
            const endpoint = `/book_times/${params.branch_id}`;
            const queryParams = new URLSearchParams({
                service_ids: params.service_ids.join(','),
                date_from: params.date_from,
                date_to: params.date_to,
                ...(params.master_id && { staff_id: params.master_id.toString() })
            });

            const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);

            if (!result.success || !result.data) {
                return {
                    success: false,
                    message: "Не удалось получить доступные слоты",
                    slots: []
                };
            }

            // Форматируем слоты для удобного отображения
            const formattedSlots = result.data.map((day: any) => ({
                date: day.date,
                slots: day.times.map((time: any) => ({
                    time: time.time,
                    master_id: time.staff_id,
                    master_name: time.staff_name,
                    duration: time.duration,
                    available: time.available
                })).filter((slot: any) => slot.available)
            })).filter((day: any) => day.slots.length > 0);

            logger.info(`Найдено слотов: ${formattedSlots.length} дней`, {
                branch_id: params.branch_id,
                service_ids: params.service_ids
            });

            return {
                success: true,
                message: `Найдены доступные слоты с ${params.date_from} по ${params.date_to}`,
                slots: formattedSlots,
                total_days: formattedSlots.length,
                total_slots: formattedSlots.reduce((sum: number, day: any) => sum + day.slots.length, 0)
            };

        } catch (error) {
            logger.error("Ошибка получения доступных слотов", error as Error);
            return {
                success: false,
                error: "Не удалось получить доступные слоты. Попробуйте позже или обратитесь к администратору.",
                slots: []
            };
        }
    }
);

// Создание записи клиента
export const create_booking = traceable(
    async (context: EnhancedState, params: {
        branch_id: number;
        service_ids: number[];
        master_id: number;
        datetime: string;
        client_name: string;
        client_phone: string;
        comment?: string;
    }) => {
        const logger = LoggerFactory.create("create_booking");
        logger.debug("Создание записи", params);

        try {
            // Сначала проверяем/создаем клиента
            const clientData = await findOrCreateClient(params.client_phone, params.client_name);

            if (!clientData.success) {
                return {
                    success: false,
                    error: "Не удалось создать клиента в системе"
                };
            }

            // Создаем запись
            const bookingData = {
                company_id: params.branch_id,
                staff_id: params.master_id,
                services: params.service_ids.map(id => ({ id })),
                client_id: clientData.client_id,
                datetime: params.datetime,
                comment: params.comment || "",
                send_sms: false // Можно настроить
            };

            const result = await yclientsAPI.makeRequest('/book_record', 'POST', bookingData);

            if (!result.success) {
                return {
                    success: false,
                    error: result.meta?.message || "Не удалось создать запись"
                };
            }

            logger.info("Запись успешно создана", {
                booking_id: result.data.id,
                client_phone: params.client_phone,
                datetime: params.datetime
            });

            return {
                success: true,
                message: `Отлично! Вы записаны на ${params.datetime}. Номер записи: ${result.data.id}`,
                booking_id: result.data.id,
                client_id: clientData.client_id,
                datetime: params.datetime,
                branch_id: params.branch_id,
                services: params.service_ids
            };

        } catch (error) {
            logger.error("Ошибка создания записи", error as Error);
            return {
                success: false,
                error: "Не удалось создать запись. Попробуйте позже или обратитесь к администратору."
            };
        }
    }
);

// Получение записей клиента
export const get_client_bookings = traceable(
    async (context: EnhancedState, params: {
        client_phone: string;
        date_from?: string;
        date_to?: string;
    }) => {
        const logger = LoggerFactory.create("get_client_bookings");
        logger.debug("Поиск записей клиента", params);

        try {
            // Нормализуем номер телефона
            const normalizedPhone = normalizePhoneNumber(params.client_phone);

            // Находим клиента по телефону
            const clientResult = await yclientsAPI.makeRequest(`/clients?phone=${normalizedPhone}`);

            if (!clientResult.success || !clientResult.data?.length) {
                return {
                    success: true,
                    message: "Записи по этому номеру телефона не найдены",
                    bookings: []
                };
            }

            const client = clientResult.data[0];

            // Получаем записи клиента
            const dateFrom = params.date_from || new Date().toISOString().split('T')[0];
            const dateTo = params.date_to || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const bookingsResult = await yclientsAPI.makeRequest(
                `/records?client_id=${client.id}&date_from=${dateFrom}&date_to=${dateTo}`
            );

            if (!bookingsResult.success) {
                return {
                    success: false,
                    error: "Не удалось получить записи клиента"
                };
            }

            // Форматируем записи для отображения
            const formattedBookings = bookingsResult.data.map((booking: any) => ({
                id: booking.id,
                datetime: booking.datetime,
                formattedDate: new Date(booking.datetime).toLocaleDateString('ru-RU'),
                formattedTime: new Date(booking.datetime).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit'
                }),
                services: booking.services.map((s: any) => s.title).join(', '),
                master: {
                    id: booking.staff.id,
                    name: booking.staff.name
                },
                branch_name: booking.company.title,
                status: booking.attend_status,
                cost: booking.cost,
                comment: booking.comment
            }));

            logger.info(`Найдено записей: ${formattedBookings.length}`, {
                client_phone: normalizedPhone,
                client_id: client.id
            });

            return {
                success: true,
                message: `Найдено ${formattedBookings.length} записей`,
                bookings: formattedBookings,
                client_info: {
                    id: client.id,
                    name: client.name,
                    phone: client.phone
                }
            };

        } catch (error) {
            logger.error("Ошибка получения записей клиента", error as Error);
            return {
                success: false,
                error: "Не удалось найти записи. Проверьте номер телефона или обратитесь к администратору."
            };
        }
    }
);

// Отмена записи
export const cancel_booking = traceable(
    async (context: EnhancedState, params: {
        booking_id: number;
        reason?: string;
    }) => {
        const logger = LoggerFactory.create("cancel_booking");
        logger.debug("Отмена записи", params);

        try {
            const result = await yclientsAPI.makeRequest(`/record/${params.booking_id}`, 'DELETE', {
                reason: params.reason || "Отмена по просьбе клиента"
            });

            if (!result.success) {
                return {
                    success: false,
                    error: result.meta?.message || "Не удалось отменить запись"
                };
            }

            logger.info("Запись успешно отменена", {
                booking_id: params.booking_id,
                reason: params.reason
            });

            return {
                success: true,
                message: "Готово! Ваша запись отменена. Будем рады видеть Вас в другое время ☺️",
                booking_id: params.booking_id,
                cancellation_reason: params.reason
            };

        } catch (error) {
            logger.error("Ошибка отмены записи", error as Error);
            return {
                success: false,
                error: "Не удалось отменить запись. Обратитесь к администратору."
            };
        }
    }
);

// Получение услуг филиала
export const get_services = traceable(
    async (context: EnhancedState, params: {
        branch_id: number;
        category_id?: number;
    }) => {
        const logger = LoggerFactory.create("get_services");
        logger.debug("Получение услуг филиала", params);

        try {
            let endpoint = `/company/${params.branch_id}/services`;
            if (params.category_id) {
                endpoint += `?category_id=${params.category_id}`;
            }

            const result = await yclientsAPI.makeRequest(endpoint);

            if (!result.success || !result.data) {
                return {
                    success: false,
                    error: "Не удалось получить список услуг"
                };
            }

            // Форматируем услуги для отображения
            const formattedServices = result.data.services.map((service: any) => ({
                id: service.id,
                title: service.title,
                price_min: service.price_min,
                price_max: service.price_max,
                duration: service.duration,
                category: service.category_id,
                description: service.comment
            }));

            logger.info(`Получено услуг: ${formattedServices.length}`, {
                branch_id: params.branch_id
            });

            return {
                success: true,
                message: `Найдено ${formattedServices.length} услуг`,
                services: formattedServices,
                branch_id: params.branch_id
            };

        } catch (error) {
            logger.error("Ошибка получения услуг", error as Error);
            return {
                success: false,
                error: "Не удалось получить список услуг. Попробуйте позже."
            };
        }
    }
);

// Получение мастеров филиала
export const get_masters = traceable(
    async (context: EnhancedState, params: {
        branch_id: number;
        service_id?: number;
    }) => {
        const logger = LoggerFactory.create("get_masters");
        logger.debug("Получение мастеров филиала", params);

        try {
            let endpoint = `/company/${params.branch_id}/staff`;
            if (params.service_id) {
                endpoint += `?service_id=${params.service_id}`;
            }

            const result = await yclientsAPI.makeRequest(endpoint);

            if (!result.success || !result.data) {
                return {
                    success: false,
                    error: "Не удалось получить информацию о мастерах"
                };
            }

            // Форматируем информацию о мастерах
            const formattedMasters = result.data.map((master: any) => ({
                id: master.id,
                name: master.name,
                specialization: master.specialization,
                rating: master.rating,
                avatar: master.avatar,
                experience_years: master.experience_years,
                services: master.services?.map((s: any) => s.title) || []
            }));

            logger.info(`Получено мастеров: ${formattedMasters.length}`, {
                branch_id: params.branch_id,
                service_id: params.service_id
            });

            return {
                success: true,
                message: `В филиале работает ${formattedMasters.length} мастеров`,
                masters: formattedMasters,
                branch_id: params.branch_id
            };

        } catch (error) {
            logger.error("Ошибка получения мастеров", error as Error);
            return {
                success: false,
                error: "Не удалось получить информацию о мастерах. Попробуйте позже."
            };
        }
    }
);

// Функция вызова оператора
export const connect_operator = traceable(
    async (context: EnhancedState, params: {
        reason: string;
        urgency?: string;
    }) => {
        const logger = LoggerFactory.create("connect_operator");
        logger.debug("Запрос на соединение с оператором", params);

        try {
            // Импортируем события из исходного кода
            const { DomainEvents } = await import("@/modules/events/DomainEvents");

            DomainEvents.publish("ConnectOperator", parseFloat(context.userId));

            return {
                success: true,
                message: "Я передала Ваш вопрос управляющей. Она подключится к нашему разговору в течение нескольких минут. Спасибо за терпение!",
                details: {
                    reason: params.reason,
                    urgency: params.urgency,
                    waitTime: "Ожидаемое время ожидания: 2-3 минуты",
                    alternativeContact: "Вы также можете позвонить нам по телефону +7 (495) 123-45-67"
                }
            };
        } catch (error) {
            logger.error("Ошибка соединения с оператором", error as Error);
            return {
                success: false,
                error: "Не удалось связаться с оператором",
                alternativeContact: "Пожалуйста, позвоните нам по телефону +7 (495) 123-45-67"
            };
        }
    }
);

// Дополнительная функция для получения детальной информации о записи
export const get_booking_details = traceable(
    async (context: EnhancedState, params: {
        booking_id: number;
    }) => {
        const logger = LoggerFactory.create("get_booking_details");
        logger.debug("Получение деталей записи", params);

        try {
            const result = await yclientsAPI.makeRequest(`/record/${params.booking_id}`);

            if (!result.success || !result.data) {
                return {
                    success: false,
                    error: "Запись не найдена"
                };
            }

            const booking = result.data;
            const formattedBooking = {
                id: booking.id,
                datetime: booking.datetime,
                formattedDate: new Date(booking.datetime).toLocaleDateString('ru-RU'),
                formattedTime: new Date(booking.datetime).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit'
                }),
                services: booking.services.map((s: any) => s.title).join(', '),
                master: {
                    id: booking.staff.id,
                    name: booking.staff.name
                },
                branch_name: booking.company.title,
                status: booking.attend_status,
                cost: booking.cost,
                comment: booking.comment,
                client: {
                    name: booking.client.name,
                    phone: booking.client.phone
                }
            };

            return {
                success: true,
                booking: formattedBooking
            };

        } catch (error) {
            logger.error("Ошибка получения деталей записи", error as Error);
            return {
                success: false,
                error: "Не удалось получить информацию о записи"
            };
        }
    }
);

// Функция для обновления записи (перенос времени)
export const update_booking = traceable(
    async (context: EnhancedState, params: {
        booking_id: number;
        new_datetime?: string;
        new_master_id?: number;
        new_services?: number[];
        comment?: string;
    }) => {
        const logger = LoggerFactory.create("update_booking");
        logger.debug("Обновление записи", params);

        try {
            const updateData: any = {};

            if (params.new_datetime) {
                updateData.datetime = params.new_datetime;
            }
            if (params.new_master_id) {
                updateData.staff_id = params.new_master_id;
            }
            if (params.new_services) {
                updateData.services = params.new_services.map(id => ({ id }));
            }
            if (params.comment) {
                updateData.comment = params.comment;
            }

            const result = await yclientsAPI.makeRequest(
                `/record/${params.booking_id}`,
                'PUT',
                updateData
            );

            if (!result.success) {
                return {
                    success: false,
                    error: result.meta?.message || "Не удалось обновить запись"
                };
            }

            logger.info("Запись успешно обновлена", {
                booking_id: params.booking_id,
                new_datetime: params.new_datetime
            });

            return {
                success: true,
                message: "Запись успешно обновлена!",
                booking_id: params.booking_id,
                updated_fields: Object.keys(updateData)
            };

        } catch (error) {
            logger.error("Ошибка обновления записи", error as Error);
            return {
                success: false,
                error: "Не удалось обновить запись. Обратитесь к администратору."
            };
        }
    }
);

// Функция для получения статистики филиала
export const get_branch_stats = traceable(
    async (context: EnhancedState, params: {
        branch_id: number;
        date_from?: string;
        date_to?: string;
    }) => {
        const logger = LoggerFactory.create("get_branch_stats");
        logger.debug("Получение статистики филиала", params);

        try {
            const dateFrom = params.date_from || new Date().toISOString().split('T')[0];
            const dateTo = params.date_to || new Date().toISOString().split('T')[0];

            // Получаем записи за период
            const recordsResult = await yclientsAPI.makeRequest(
                `/records?company_id=${params.branch_id}&date_from=${dateFrom}&date_to=${dateTo}`
            );

            if (!recordsResult.success) {
                return {
                    success: false,
                    error: "Не удалось получить статистику"
                };
            }

            const records = recordsResult.data || [];

            // Вычисляем базовую статистику
            const stats = {
                total_bookings: records.length,
                completed_bookings: records.filter((r: any) => r.attend_status === 1).length,
                cancelled_bookings: records.filter((r: any) => r.attend_status === -1).length,
                no_show_bookings: records.filter((r: any) => r.attend_status === 0).length,
                total_revenue: records
                    .filter((r: any) => r.attend_status === 1)
                    .reduce((sum: number, r: any) => sum + (r.cost || 0), 0),
                popular_services: getPopularServices(records),
                busy_hours: getBusyHours(records)
            };

            return {
                success: true,
                stats,
                period: { from: dateFrom, to: dateTo },
                branch_id: params.branch_id
            };

        } catch (error) {
            logger.error("Ошибка получения статистики", error as Error);
            return {
                success: false,
                error: "Не удалось получить статистику филиала"
            };
        }
    }
);

// Вспомогательные функции

// Поиск или создание клиента
async function findOrCreateClient(phone: string, name: string): Promise<{
    success: boolean;
    client_id?: number;
    error?: string;
}> {
    const logger = LoggerFactory.create("findOrCreateClient");

    try {
        const normalizedPhone = normalizePhoneNumber(phone);

        // Сначала ищем существующего клиента
        const searchResult = await yclientsAPI.makeRequest(`/clients?phone=${normalizedPhone}`);

        if (searchResult.success && searchResult.data?.length > 0) {
            logger.info("Клиент найден", { client_id: searchResult.data[0].id, phone: normalizedPhone });
            return {
                success: true,
                client_id: searchResult.data[0].id
            };
        }

        // Если клиент не найден, создаем нового
        const createResult = await yclientsAPI.makeRequest('/client', 'POST', {
            name: name,
            phone: normalizedPhone,
            email: "", // Опционально
            birthday: "", // Опционально
            comment: "Создан через бота администратора"
        });

        if (!createResult.success) {
            return {
                success: false,
                error: createResult.meta?.message || "Не удалось создать клиента"
            };
        }

        logger.info("Клиент создан", { client_id: createResult.data.id, phone: normalizedPhone });
        return {
            success: true,
            client_id: createResult.data.id
        };

    } catch (error) {
        logger.error("Ошибка поиска/создания клиента", error as Error);
        return {
            success: false,
            error: "Ошибка при работе с данными клиента"
        };
    }
}

// Нормализация номера телефона
function normalizePhoneNumber(phone: string): string {
    // Удаляем все нецифровые символы
    const digitsOnly = phone.replace(/\D/g, '');

    // Приводим к формату +7XXXXXXXXXX
    if (digitsOnly.length === 11 && digitsOnly.startsWith('8')) {
        return '+7' + digitsOnly.substring(1);
    } else if (digitsOnly.length === 11 && digitsOnly.startsWith('7')) {
        return '+' + digitsOnly;
    } else if (digitsOnly.length === 10) {
        return '+7' + digitsOnly;
    }

    return phone; // Возвращаем исходный, если не смогли нормализовать
}

// Валидация даты
function validateDate(dateString: string): boolean {
    const date = new Date(dateString);
    const now = new Date();

    // Проверяем, что дата валидна и не в прошлом
    return date instanceof Date && !isNaN(date.getTime()) && date >= now;
}

// Форматирование даты для отображения
function formatDateForDisplay(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

// Форматирование времени для отображения
function formatTimeForDisplay(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Получение популярных услуг из записей
function getPopularServices(records: any[]): Array<{service: string, count: number}> {
    const serviceCount: Record<string, number> = {};

    records.forEach(record => {
        if (record.services) {
            record.services.forEach((service: any) => {
                serviceCount[service.title] = (serviceCount[service.title] || 0) + 1;
            });
        }
    });

    return Object.entries(serviceCount)
        .map(([service, count]) => ({ service, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
}

// Получение самых загруженных часов
function getBusyHours(records: any[]): Array<{hour: number, count: number}> {
    const hourCount: Record<number, number> = {};

    records.forEach(record => {
        if (record.datetime) {
            const hour = new Date(record.datetime).getHours();
            hourCount[hour] = (hourCount[hour] || 0) + 1;
        }
    });

    return Object.entries(hourCount)
        .map(([hour, count]) => ({ hour: parseInt(hour), count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
}