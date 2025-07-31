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
import {AdvancedRescheduleAnalyzer} from "@/modules/integrations/y2clients/AdvancedRescheduleAnalyzer";

//todo: вынести настройку контекста в конфиг














interface ClientBooking {
    id: number;
    company_id: number;
    staff_id: number;
    datetime: string;
    date: string;
    services: Array<{
        id: number;
        title: string;
        cost: number;
    }>;
    staff: {
        id: number;
        name: string;
        specialization: string;
    };
    client: {
        id: number;
        name: string;
        phone: string;
    };
    seance_length: number;
    confirmed: number;
    deleted: boolean;
}

interface YClientsClient {
    id: number;
    name: string;
    phone: string;
    email: string;
}




export const update_booking = async (context: EnhancedState, params: {
    booking_id: number;
    client_phone: string;
    new_datetime: string;
    comment?: string;
}) =>
{
    const logger = LoggerFactory.create("update_booking");

    try {
        const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
        const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
        const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);

        // Получаем сырые данные о записях клиента
        const clientBookingsResult = await fetchClientBookingsRaw(params.client_phone);
        const userInput = context?.currentHumanMessage?.content;

        if (!clientBookingsResult.success || !clientBookingsResult.bookings) {
            return {
                success: false,
                error: "Не удалось найти Ваши записи"
            };
        }

        // Форматируем записи для работы
        const formattedBookings = await Promise.all(
            clientBookingsResult.bookings.map(async (booking) => {
                const bookingDate = new Date(booking.datetime);
                const branch = await cacheService.getBranchById(booking.company_id);

                return {
                    id: booking.id,
                    branch_id: booking.company_id,
                    branch_name: branch?.name || 'Неизвестный филиал',
                    date: formatDateForUser(bookingDate),
                    time: formatTimeForUser(booking.datetime.split('T')[1]),
                    datetime: booking.datetime,
                    master_name: booking.staff.name,
                    master_id: booking.staff.id,
                    services: booking.services.map(service => ({
                        id: service.id,
                        title: service.title,
                        cost: service.cost
                    })),
                    total_cost: booking.services.reduce((sum, service) => sum + service.cost, 0),
                    duration: Math.floor(booking.seance_length / 60),
                    seance_length: booking.seance_length,
                    clientId: booking.client.id,
                    client_name: booking.client.name,
                    is_past: bookingDate < new Date(),
                    can_reschedule: bookingDate > new Date(Date.now() + 24 * 60 * 60 * 1000)
                };
            })
        );

        // Определяем ID записи для обновления с помощью ИИ-парсинга
        let selectedBookingId: number | null = null;

        if (userInput) {
            selectedBookingId = await selectBookingIdFromInput(
                userInput,
                formattedBookings,
                context
            );
        }

        if (!selectedBookingId) {
            selectedBookingId = params.booking_id
        }

        const currentBooking = formattedBookings.find(
            booking => booking.id === selectedBookingId
        );

        if (!currentBooking) {
            return {
                success: false,
                error: "Запись не найдена"
            };
        }

        if (currentBooking.is_past) {
            return {
                success: false,
                error: "Нельзя изменить прошедшую запись"
            };
        }

        const parsedResult = await dateParser.parseDateAndTime(
            params.new_datetime,
            currentBooking.datetime
        );

        logger.debug("Результат парсинга даты и времени:", parsedResult);

        if (!parsedResult.success || !parsedResult.datetime) {
            return {
                success: false,
                error: parsedResult.error || "Не удалось понять новое время для переноса. Попробуйте формат: 'завтра в 15:30' или '15:30'"
            };
        }

        const finalDateTime = parsedResult.datetime;

        if (!finalDateTime) {
            return {
                success: false,
                error: "Не указано новое время для переноса"
            };
        }

        const updateData = {
            staff_id: currentBooking.master_id, // Мастер остается тот же
            datetime: finalDateTime,
            client: {
                phone: params.client_phone.replace('+', ''),
                name: currentBooking.client_name
            },
            services: currentBooking.services.map(service => ({
                id: service.id
            })),
            seance_length: currentBooking.seance_length
        };


        const updateResult = await yclientsAPI.makeRequest(
            `/record/${currentBooking.branch_id}/${selectedBookingId}?client_id=${currentBooking.clientId}`,
            'PUT',
            updateData
        );

        if (!updateResult.success) {
            return {
                success: false,
                error: updateResult.meta?.message || "Не удалось перенести запись. Возможно, выбранное время уже занято."
            };
        }

        logger.info("Запись перенесена", {
            booking_id: selectedBookingId,
            old_datetime: currentBooking.datetime,
            new_datetime: finalDateTime,
            master_id: currentBooking.master_id
        });

        const services = currentBooking.services.map(s => s.title).join(', ');
        const newDate = formatDateForUser(new Date(finalDateTime));
        const newTime = formatTimeForUser(finalDateTime.split('T')[1]);

        // Создаем понятное сообщение об изменениях
        let changeMessage = '';
        if (newDate === currentBooking.date) {
            changeMessage = `⏰ Время изменено: ${currentBooking.time} → ${newTime}`;
        } else {
            changeMessage = `📅 Дата и время изменены: ${currentBooking.date} ${currentBooking.time} → ${newDate} ${newTime}`;
        }

        return {
            success: true,
            message: `✅ Запись успешно перенесена!

${changeMessage}

📋 Обновленная запись:
📅 ${newDate} в ${newTime}
💼 ${services}
👩‍💼 Мастер: ${currentBooking.master_name}
🏢 Филиал: ${currentBooking.branch_name}
💰 Стоимость: ${currentBooking.total_cost}₽

Ждем Вас! 😊`,
            updated_booking: {
                id: selectedBookingId,
                old_date: currentBooking.date,
                old_time: currentBooking.time,
                new_date: newDate,
                new_time: newTime,
                master_name: currentBooking.master_name,
                services: currentBooking.services,
                branch_name: currentBooking.branch_name
            }
        };

    } catch (error) {
        logger.error("Ошибка переноса записи", error as Error);
        return {
            success: false,
            error: "Не удалось перенести запись. Обратитесь к администратору."
        };
    }
};

function extractTimeFromInput(userInput: string): string | undefined {
    const timePatterns = [
        /\b(\d{1,2}):(\d{2})\b/,     // 14:30, 9:15
        /\b(\d{1,2})\.(\d{2})\b/,    // 14.30, 9.15
        /\b(\d{1,2})\s*:\s*(\d{2})\b/, // 14 : 30
        /в\s*(\d{1,2}):(\d{2})/,     // в 14:30
        /на\s*(\d{1,2}):(\d{2})/,    // на 14:30
    ];

    for (const pattern of timePatterns) {
        const match = userInput.match(pattern);
        if (match) {
            const hours = parseInt(match[1]);
            const minutes = parseInt(match[2]);

            if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
                return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
            }
        }
    }

    return undefined;
}

export const get_available_times_for_reschedule = async (context: EnhancedState, params: {
    booking_id: number;
    client_phone: string;
    new_date_input: string;
    keep_master: boolean;
}) =>
{
    const logger = LoggerFactory.create("get_smart_available_times_for_reschedule");

    try {
        const dateParser = DIContainer.get<AIDateParserService>(AIDateParserService);

        // Получаем информацию о текущей записи
        const clientBookingsResult = await fetchClientBookingsRaw(params.client_phone);
        const userInput = context?.currentHumanMessage?.content;

        if (!clientBookingsResult.success || !clientBookingsResult.bookings) {
            return {
                success: false,
                error: "Не удалось найти Ваши записи"
            };
        }

        const formattedBookings = await Promise.all(
            clientBookingsResult.bookings.map(async (booking) => {
                const bookingDate = new Date(booking.datetime);
                const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
                const branch = await cacheService.getBranchById(booking.company_id);

                return {
                    id: booking.id,
                    branch_id: booking.company_id,
                    branch_name: branch?.name,
                    date: formatDateForUser(bookingDate),
                    time: formatTimeForUser(booking.datetime.split('T')[1]),
                    datetime: booking.datetime,
                    master_name: booking.staff.name,
                    master_id: booking.staff.id,
                    services: booking.services.map(service => ({
                        id: service.id,
                        title: service.title,
                        cost: service.cost
                    })),
                    duration: Math.floor(booking.seance_length / 60),
                    seance_length: booking.seance_length,
                    clientId: booking.client.id,
                };
            })
        );

        let selectedBookingId: number | null = await selectBookingIdFromInput(
            userInput,
            formattedBookings,
            context
        );

        if (!selectedBookingId) {
            selectedBookingId = params.booking_id;
        }

        const currentBooking = formattedBookings.find(
            booking => booking.id === selectedBookingId
        );

        if (!currentBooking) {
            return {
                success: false,
                error: "Запись не найдена"
            };
        }

        const parsedDateResult = await dateParser.parseDate(params.new_date_input);

        if (!parsedDateResult.success || !parsedDateResult.date) {
            return {
                success: false,
                error: `Не удалось понять дату "${params.new_date_input}". Попробуйте: "завтра", "понедельник" или "25 июня"`
            };
        }

        const newDate = parsedDateResult.date;
        const today = new Date();
        today.setHours(3, 0, 0, 0);

        if (newDate < today) {
            return {
                success: false,
                error: "Нельзя перенести на прошедшую дату"
            };
        }

        const targetDate = newDate.toISOString().split('T')[0];

        // Определяем мастеров для анализа
        let staffIds: number[] = [];
        if (params.keep_master !== false) {
            staffIds = [currentBooking.master_id];
        } else {
            const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
            const allStaff = await cacheService.getStaffForService(
                currentBooking.branch_id,
                currentBooking.services[0].id
            );
            staffIds = allStaff.map((staff: { id: any; }) => staff.id);
        }

        // Используем продвинутый анализатор
        const analyzer = new AdvancedRescheduleAnalyzer();
        const allAvailableSlots: Array<{
            staff_id: number;
            staff_name: string;
            time: string;
            formatted: string;
            source: string;
            explanation?: string;
        }> = [];

        let mainMessage: string | null = null; // Для хранения основного сообщения

        for (const staffId of staffIds) {
            const result = await analyzer.getAvailableTimesWithSimulation({
                currentBooking,
                targetDate,
                staffId,
                serviceDuration: currentBooking.duration,
                requestedTime: userInput ? extractTimeFromInput(userInput) : undefined
            });

            if (result.success && result.availableSlots.length > 0) {
                const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
                const staff = await cacheService.getStaffById(
                    currentBooking.branch_id,
                    currentBooking.services[0].id,
                    staffId
                );

                if (staff) {
                    const staffSlots = result.availableSlots.map((slot: any) => ({
                        staff_id: staffId,
                        staff_name: staff.name,
                        ...slot
                    }));

                    allAvailableSlots.push(...staffSlots);

                    // Используем готовое сообщение из анализатора
                    if (!mainMessage) {
                        mainMessage = result.userFriendlyMessage;
                    }
                }
            } else if (result.success && !mainMessage) {
                // Сохраняем сообщение об отсутствии слотов
                mainMessage = result.userFriendlyMessage;
            }
        }

        // Если не нашли слотов ни у одного мастера
        if (allAvailableSlots.length === 0) {
            const masterText = params.keep_master !== false ?
                `у мастера ${currentBooking.master_name}` :
                'ни у одного мастера';

            return {
                success: true,
                message: mainMessage || `На ${formatDateForUser(newDate)} нет свободного времени ${masterText}. Попробуйте другую дату или мастера.`,
                no_slots: true,
                requested_date: formatDateForUser(newDate),
                can_reschedule: false
            };
        }

        return {
            success: true,
            message: "Перенос возможен",
            next_step: "update_booking"
        };

    } catch (error) {
        logger.error("Ошибка умного поиска времени для переноса", error as Error);
        return {
            success: false,
            error: "Не удалось найти доступное время. Попробуйте позже."
        };
    }
};




// Получение доступных мастеров для переноса записи
// export const get_available_masters_for_reschedule = async (context: EnhancedState, params: {
//     booking_id: number;
//     client_phone: string;
//     keep_datetime?: boolean;
// }) =>
// {
//     const logger = LoggerFactory.create("get_available_masters_for_reschedule");
//
//     try {
//         const yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//         const cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//
//         // Получаем информацию о текущей записи
//         const clientBookingsResult = await get_client_bookings(context, {
//             client_phone: params.client_phone
//         });
//
//         if (!clientBookingsResult.success || !clientBookingsResult.bookings) {
//             return {
//                 success: false,
//                 error: "Не удалось найти Ваши записи"
//             };
//         }
//
//         const currentBooking = clientBookingsResult.bookings.find(
//             booking => booking.id === params.booking_id
//         );
//
//         if (!currentBooking) {
//             return {
//                 success: false,
//                 error: "Запись не найдена"
//             };
//         }
//
//         if (!currentBooking.can_reschedule) {
//             return {
//                 success: false,
//                 error: "Запись нельзя перенести (слишком поздно)"
//             };
//         }
//
//         // Получаем всех мастеров для данной услуги
//         const allStaff = await cacheService.getStaffForService(
//             currentBooking.branch_id,
//             currentBooking.services[0].id
//         );
//
//         // Исключаем текущего мастера
//         const otherStaff = allStaff.filter(staff => staff.id !== currentBooking.master_id);
//
//         if (otherStaff.length === 0) {
//             return {
//                 success: false,
//                 error: "К сожалению, эту услугу выполняет только один мастер. Можно изменить только время записи."
//             };
//         }
//
//         let availableMasters: Array<{
//             id: number;
//             name: string;
//             price: string;
//             has_slots?: boolean;
//             available_times?: string[];
//         }> = [];
//
//         if (params.keep_datetime !== false) {
//             // Проверяем доступность в то же время
//             const currentDateTime = new Date(currentBooking.datetime);
//             const targetDate = currentDateTime.toISOString().split('T')[0];
//             const targetTime = currentDateTime.toTimeString().slice(0, 5);
//
//             for (const staff of otherStaff) {
//                 try {
//                     const endpoint = `/book_times/${currentBooking.branch_id}/${staff.id}/${targetDate}`;
//                     const queryParams = new URLSearchParams();
//                     queryParams.append('service_ids[]', currentBooking.services[0].id.toString());
//
//                     const result = await yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);
//
//                     const hasTargetTime = result.success &&
//                         result.data &&
//                         result.data.some((slot: any) =>
//                             slot.time === targetTime + ':00' && slot.available !== false
//                         );
//
//                     availableMasters.push({
//                         id: staff.id,
//                         name: staff.name,
//                         price: staff.price ? `${staff.price.min || staff.price.max}₽` : 'по запросу',
//                         has_slots: hasTargetTime
//                     });
//                 } catch (error) {
//                     logger.warn(`Ошибка проверки доступности мастера ${staff.id}`, error as Error);
//                     availableMasters.push({
//                         id: staff.id,
//                         name: staff.name,
//                         price: staff.price ? `${staff.price.min || staff.price.max}₽` : 'по запросу',
//                         has_slots: false
//                     });
//                 }
//             }
//         } else {
//             // Просто показываем всех доступных мастеров
//             availableMasters = otherStaff.map(staff => ({
//                 id: staff.id,
//                 name: staff.name,
//                 price: staff.price ? `${staff.price.min || staff.price.max}₽` : 'по запросу'
//             }));
//         }
//
//         let message = `Доступные мастера для Вашей услуги:\n\n`;
//         message += `**Текущий мастер:** ${currentBooking.master_name}\n\n`;
//         message += `**Другие мастера:**\n`;
//
//         availableMasters.forEach((master, index) => {
//             message += `${index + 1}. 👩‍💼 ${master.name}\n`;
//             message += `   💰 Цена: ${master.price}\n`;
//
//             if (params.keep_datetime !== false) {
//                 const timeText = formatTimeForUser(currentBooking.datetime.split('T')[1]);
//                 if (master.has_slots) {
//                     message += `   ✅ Свободен в ${timeText}\n`;
//                 } else {
//                     message += `   ❌ Занят в ${timeText}\n`;
//                 }
//             }
//
//             message += `\n`;
//         });
//
//         if (params.keep_datetime !== false) {
//             const availableAtSameTime = availableMasters.filter(m => m.has_slots);
//             if (availableAtSameTime.length === 0) {
//                 message += `\n⚠️ К сожалению, в это же время никто не свободен. Выберите мастера и мы найдем свободное время.`;
//             }
//         }
//
//         return {
//             success: true,
//             message,
//             available_masters: availableMasters,
//             current_booking: currentBooking,
//             can_keep_time: params.keep_datetime !== false,
//             next_step: "update_booking"
//         };
//
//     } catch (error) {
//         logger.error("Ошибка поиска мастеров для переноса", error as Error);
//         return {
//             success: false,
//             error: "Не удалось найти доступных мастеров. Попробуйте позже."
//         };
//     }
// };



// Функция соединения с оператором