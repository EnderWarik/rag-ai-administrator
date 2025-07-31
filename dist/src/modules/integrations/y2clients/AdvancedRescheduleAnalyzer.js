"use strict";
// import {Logger} from "../../../modules/logger/Logger";
// import {YClientsAPI} from "../../../modules/integrations/y2clients/YClientsAPI";
// import {JsonCacheService} from "@/modules/integrations/y2clients/sync-data/YClientsCacheService";
// import {LoggerFactory} from "../../../modules/logger/LoggerFactory";
// import {DIContainer} from "../../../modules/di/DIContainer";
//
// export class AdvancedRescheduleAnalyzer {
//     private logger: Logger;
//     private yclientsAPI: YClientsAPI;
//     private cacheService: JsonCacheService;
//
//     constructor() {
//         this.logger = LoggerFactory.create(this.constructor.name);
//         this.yclientsAPI = DIContainer.get<YClientsAPI>(YClientsAPI);
//         this.cacheService = DIContainer.get<JsonCacheService>(JsonCacheService);
//     }
//
//     /**
//      * Получает все записи мастера на дату и симулирует освобождение нашего времени
//      */
//     async getAvailableTimesWithSimulation(params: {
//         currentBooking: any;
//         targetDate: string;
//         staffId: number;
//         serviceDuration: number; // в минутах
//         requestedTime?: string; // конкретное время если запрашивается
//     }): Promise<{
//         success: boolean;
//         availableSlots: Array<{
//             time: string;
//             formatted: string;
//             source: 'api_free' | 'self_freed' | 'gap_created';
//             explanation?: string;
//         }>;
//         message: string;
//         userFriendlyMessage: string;
//         canReschedule: boolean;
//     }> {
//         try {
//             const { currentBooking, targetDate, staffId, serviceDuration, requestedTime } = params;
//
//             // 1. Получаем все записи мастера на целевую дату
//             const allBookingsResult = await this.getAllStaffBookings(
//                 currentBooking.branch_id,
//                 staffId,
//                 targetDate
//             );
//
//             if (!allBookingsResult.success) {
//                 return {
//                     success: false,
//                     availableSlots: [],
//                     message: "Не удалось получить расписание мастера",
//                     userFriendlyMessage: "❌ Не удалось проверить расписание мастера. Попробуйте позже.",
//                     canReschedule: false
//                 };
//             }
//
//             // 2. Получаем рабочие часы мастера
//             const workingHours = await this.getStaffWorkingHours(
//                 currentBooking.branch_id,
//                 staffId,
//                 targetDate
//             );
//
//             // 3. Симулируем освобождение нашей записи
//             const bookingsWithoutOurs = this.removeOurBookingFromSchedule(
//                 allBookingsResult.bookings,
//                 currentBooking,
//                 targetDate
//             );
//
//             // 4. Находим все возможные слоты
//             const availableSlots = this.findAllPossibleSlots(
//                 bookingsWithoutOurs,
//                 workingHours,
//                 serviceDuration,
//                 currentBooking,
//                 targetDate
//             );
//
//             // 5. Генерируем понятные сообщения
//             const messages = this.generateUserFriendlyMessages(
//                 availableSlots,
//                 currentBooking,
//                 targetDate,
//                 requestedTime
//             );
//
//             return {
//                 success: true,
//                 availableSlots,
//                 message: messages.technical,
//                 userFriendlyMessage: messages.userFriendly,
//                 canReschedule: availableSlots.length > 0
//             };
//
//         } catch (error) {
//             this.logger.error("Ошибка симуляции переноса", error as Error);
//             return {
//                 success: false,
//                 availableSlots: [],
//                 message: "Ошибка анализа расписания",
//                 userFriendlyMessage: "❌ Произошла ошибка при анализе расписания. Попробуйте позже или обратитесь к администратору.",
//                 canReschedule: false
//             };
//         }
//     }
//
//     /**
//      * Получает все записи мастера на дату через API записей
//      */
//     private async getAllStaffBookings(branchId: number, staffId: number, date: string): Promise<{
//         success: boolean;
//         bookings: Array<{
//             id: number;
//             start_time: string;
//             end_time: string;
//             duration: number;
//             client_id: number;
//         }>;
//     }> {
//         try {
//             // Используем API получения записей за день
//             const endpoint = `/records/${branchId}`;
//             const queryParams = new URLSearchParams();
//             queryParams.append('staff_id', staffId.toString());
//             queryParams.append('start_date', date);
//             queryParams.append('end_date', date);
//
//             const result = await this.yclientsAPI.makeRequest(`${endpoint}?${queryParams}`);
//
//             if (!result.success || !result.data) {
//                 return { success: false, bookings: [] };
//             }
//
//             const bookings = result.data.map((booking: any) => {
//                 const startTime = booking.datetime.split('T')[1].substring(0, 8);
//                 const duration = Math.floor(booking.seance_length / 60);
//                 const endTime = this.addMinutesToTime(startTime, duration);
//
//                 return {
//                     id: booking.id,
//                     start_time: startTime,
//                     end_time: endTime,
//                     duration: duration,
//                     client_id: booking.client.id
//                 };
//             });
//
//             return { success: true, bookings };
//
//         } catch (error) {
//             this.logger.error("Ошибка получения записей мастера", error as Error);
//             return { success: false, bookings: [] };
//         }
//     }
//
//     /**
//      * Получает рабочие часы мастера (упрощенная версия)
//      */
//     private async getStaffWorkingHours(branchId: number, staffId: number, date: string): Promise<{
//         start: string;
//         end: string;
//     }> {
//         // В реальности нужно получать через API, пока используем дефолтные
//         return {
//             start: "09:00:00",
//             end: "21:00:00"
//         };
//     }
//
//     /**
//      * Убирает нашу запись из расписания для симуляции
//      */
//     private removeOurBookingFromSchedule(
//         allBookings: any[],
//         currentBooking: any,
//         targetDate: string
//     ): any[] {
//         const currentDate = new Date(currentBooking.datetime).toISOString().split('T')[0];
//
//         // Если переносим на ту же дату у того же мастера - убираем нашу запись
//         if (targetDate === currentDate) {
//             return allBookings.filter(booking =>
//                 booking.id !== currentBooking.id
//             );
//         }
//
//         return allBookings;
//     }
//
//     /**
//      * Находит все возможные слоты с учетом освобожденного времени
//      */
//     private findAllPossibleSlots(
//         existingBookings: any[],
//         workingHours: { start: string; end: string },
//         serviceDuration: number,
//         currentBooking: any,
//         targetDate: string
//     ): Array<{
//         time: string;
//         formatted: string;
//         source: 'api_free' | 'self_freed' | 'gap_created';
//         explanation?: string;
//     }> {
//         const slots: Array<{
//             time: string;
//             formatted: string;
//             source: 'api_free' | 'self_freed' | 'gap_created';
//             explanation?: string;
//         }> = [];
//
//         // Сортируем существующие записи по времени
//         const sortedBookings = existingBookings.sort((a, b) =>
//             a.start_time.localeCompare(b.start_time)
//         );
//
//         const workStart = this.timeToMinutes(workingHours.start);
//         const workEnd = this.timeToMinutes(workingHours.end);
//         const currentDate = new Date(currentBooking.datetime).toISOString().split('T')[0];
//         const isCurrentDateAndMaster = targetDate === currentDate;
//
//         // Проверяем слот перед первой записью
//         if (sortedBookings.length > 0) {
//             const firstBookingStart = this.timeToMinutes(sortedBookings[0].start_time);
//             if (firstBookingStart - workStart >= serviceDuration) {
//                 for (let time = workStart; time <= firstBookingStart - serviceDuration; time += 30) {
//                     const timeStr = this.minutesToTime(time);
//                     slots.push({
//                         time: timeStr,
//                         formatted: formatTimeForUser(timeStr),
//                         source: 'api_free',
//                         explanation: 'Свободное время до первой записи'
//                     });
//                 }
//             }
//         }
//
//         // Проверяем промежутки между записями
//         for (let i = 0; i < sortedBookings.length - 1; i++) {
//             const currentEnd = this.timeToMinutes(sortedBookings[i].end_time);
//             const nextStart = this.timeToMinutes(sortedBookings[i + 1].start_time);
//
//             const gapDuration = nextStart - currentEnd;
//
//             if (gapDuration >= serviceDuration) {
//                 for (let time = currentEnd; time <= nextStart - serviceDuration; time += 30) {
//                     const timeStr = this.minutesToTime(time);
//                     slots.push({
//                         time: timeStr,
//                         formatted: formatTimeForUser(timeStr),
//                         source: 'api_free',
//                         explanation: 'Свободный промежуток между записями'
//                     });
//                 }
//             }
//         }
//
//         // Проверяем время после последней записи
//         if (sortedBookings.length > 0) {
//             const lastBookingEnd = this.timeToMinutes(sortedBookings[sortedBookings.length - 1].end_time);
//             if (workEnd - lastBookingEnd >= serviceDuration) {
//                 for (let time = lastBookingEnd; time <= workEnd - serviceDuration; time += 30) {
//                     const timeStr = this.minutesToTime(time);
//                     slots.push({
//                         time: timeStr,
//                         formatted: formatTimeForUser(timeStr),
//                         source: 'api_free',
//                         explanation: 'Свободное время после последней записи'
//                     });
//                 }
//             }
//         }
//
//         // СПЕЦИАЛЬНАЯ ЛОГИКА: если переносим на ту же дату у того же мастера
//         if (isCurrentDateAndMaster) {
//             const ourOriginalStart = this.timeToMinutes(currentBooking.time + ':00');
//             const ourOriginalEnd = ourOriginalStart + currentBooking.duration;
//
//             // Добавляем слоты в освободившемся времени
//             this.addSelfFreedSlots(slots, ourOriginalStart, ourOriginalEnd, serviceDuration, sortedBookings);
//         }
//
//         // Убираем дубликаты и сортируем
//         const uniqueSlots = this.removeDuplicateSlots(slots);
//
//         return uniqueSlots.sort((a, b) => a.time.localeCompare(b.time));
//     }
//
//     /**
//      * Добавляет слоты в освободившемся от нашей записи времени
//      */
//     private addSelfFreedSlots(
//         slots: any[],
//         ourStart: number,
//         ourEnd: number,
//         serviceDuration: number,
//         otherBookings: any[]
//     ): void {
//         // Проверяем, можно ли использовать освободившееся время
//         for (let time = ourStart; time <= ourEnd - serviceDuration; time += 30) {
//             const slotStart = time;
//             const slotEnd = time + serviceDuration;
//
//             // Проверяем, не пересекается ли новый слот с другими записями
//             const hasConflict = otherBookings.some(booking => {
//                 const bookingStart = this.timeToMinutes(booking.start_time);
//                 const bookingEnd = this.timeToMinutes(booking.end_time);
//
//                 return !(slotEnd <= bookingStart || slotStart >= bookingEnd);
//             });
//
//             if (!hasConflict) {
//                 const timeStr = this.minutesToTime(time);
//                 slots.push({
//                     time: timeStr,
//                     formatted: formatTimeForUser(timeStr),
//                     source: 'self_freed',
//                     explanation: 'Время освободится после переноса Вашей записи'
//                 });
//             }
//         }
//     }
//
//     /**
//      * Генерирует понятные сообщения для пользователя
//      */
//     private generateUserFriendlyMessages(
//         availableSlots: any[],
//         currentBooking: any,
//         targetDate: string,
//         requestedTime?: string
//     ): {
//         technical: string;
//         userFriendly: string;
//     } {
//         const formattedDate = this.formatDateForUser(new Date(targetDate));
//
//         if (availableSlots.length === 0) {
//             return {
//                 technical: "Нет доступных слотов",
//                 userFriendly: `❌ **К сожалению, перенос невозможен**\n\n` +
//                     `На ${formattedDate} у мастера ${currentBooking.master_name} нет свободного времени для ${currentBooking.duration}-минутной процедуры.\n\n` +
//                     `💡 **Попробуйте:**\n` +
//                     `• Выбрать другую дату\n` +
//                     `• Рассмотреть другого мастера\n` +
//                     `• Обратиться к администратору`
//             };
//         }
//
//         // Анализируем типы слотов
//         const freeSlots = availableSlots.filter(slot => slot.source === 'api_free');
//         const selfFreedSlots = availableSlots.filter(slot => slot.source === 'self_freed');
//         const gapSlots = availableSlots.filter(slot => slot.source === 'gap_created');
//
//         let userMessage = `✅ **Отлично! Перенос возможен**\n\n`;
//         userMessage += `📅 Дата: ${formattedDate}\n`;
//         userMessage += `👩‍💼 Мастер: ${currentBooking.master_name}\n`;
//         userMessage += `💼 Услуга: ${currentBooking.services[0].title}\n`;
//         userMessage += `⏱️ Длительность: ${currentBooking.duration} минут\n\n`;
//
//         // Если запрашивалось конкретное время
//         if (requestedTime) {
//             const requestedSlot = availableSlots.find(slot =>
//                 slot.formatted === requestedTime ||
//                 slot.time.startsWith(requestedTime) ||
//                 slot.formatted.startsWith(requestedTime)
//             );
//
//             if (requestedSlot) {
//                 userMessage += `🎯 **Ваше время ${requestedTime} доступно!**\n\n`;
//
//                 if (requestedSlot.source === 'self_freed') {
//                     userMessage += `✨ **Почему это возможно:**\n`;
//                     userMessage += `Время ${requestedTime} освободится после переноса Вашей текущей записи (${currentBooking.time}).\n\n`;
//                     userMessage += `👉 Система автоматически:\n`;
//                     userMessage += `• Освободит время ${currentBooking.time}\n`;
//                     userMessage += `• Забронирует ${requestedTime}\n`;
//                     userMessage += `• Не затронет других клиентов\n\n`;
//                 } else {
//                     userMessage += `✨ Время ${requestedTime} полностью свободно!\n\n`;
//                 }
//
//                 userMessage += `💡 **Подтвердить перенос на ${requestedTime}?**`;
//
//                 return {
//                     technical: `Запрошенное время ${requestedTime} доступно (${requestedSlot.source})`,
//                     userFriendly: userMessage
//                 };
//             } else {
//                 userMessage += `⚠️ К сожалению, время ${requestedTime} занято.\n`;
//                 userMessage += `Но есть другие варианты:\n\n`;
//             }
//         }
//
//         // Показываем доступные варианты
//         userMessage += `⏰ **Доступное время:**\n\n`;
//
//         if (freeSlots.length > 0) {
//             const times = freeSlots
//                 .sort((a, b) => a.time.localeCompare(b.time))
//                 .map(slot => slot.formatted)
//                 .slice(0, 8) // Показываем максимум 8 вариантов
//                 .join(', ');
//             userMessage += `🟢 **Полностью свободно:** ${times}\n\n`;
//         }
//
//         if (selfFreedSlots.length > 0) {
//             const times = selfFreedSlots
//                 .sort((a, b) => a.time.localeCompare(b.time))
//                 .map(slot => slot.formatted)
//                 .slice(0, 5) // Показываем максимум 5 вариантов
//                 .join(', ');
//             userMessage += `🔄 **Освободится после переноса:** ${times}\n`;
//             userMessage += `   *(Эти слоты станут доступны после переноса Вашей записи)*\n\n`;
//         }
//
//         if (gapSlots.length > 0) {
//             const times = gapSlots
//                 .sort((a, b) => a.time.localeCompare(b.time))
//                 .map(slot => slot.formatted)
//                 .slice(0, 3)
//                 .join(', ');
//             userMessage += `⚡ **Появится промежуток:** ${times}\n\n`;
//         }
//
//         const totalSlots = availableSlots.length;
//         const shownSlots = Math.min(totalSlots, 16);
//
//         if (totalSlots > shownSlots) {
//             userMessage += `... и еще ${totalSlots - shownSlots} вариантов\n\n`;
//         }
//
//         userMessage += `🎯 **Выберите удобное время**`;
//
//         const technicalMessage = `Найдено ${totalSlots} слотов: ` +
//             `${freeSlots.length} свободных, ` +
//             `${selfFreedSlots.length} освобождаемых, ` +
//             `${gapSlots.length} создаваемых`;
//
//         return {
//             technical: technicalMessage,
//             userFriendly: userMessage
//         };
//     }
//
//
//     /**
//      * Убирает дублирующиеся слоты
//      */
//     private removeDuplicateSlots(slots: any[]): any[] {
//         const seen = new Set();
//         return slots.filter(slot => {
//             if (seen.has(slot.time)) {
//                 return false;
//             }
//             seen.add(slot.time);
//             return true;
//         });
//     }
//
//     /**
//      * Вспомогательные функции
//      */
//     private timeToMinutes(timeString: string): number {
//         const [hours, minutes] = timeString.split(':').map(Number);
//         return hours * 60 + minutes;
//     }
//
//     private minutesToTime(minutes: number): string {
//         const hours = Math.floor(minutes / 60);
//         const mins = minutes % 60;
//         return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:00`;
//     }
//
//     private addMinutesToTime(timeString: string, minutesToAdd: number): string {
//         const totalMinutes = this.timeToMinutes(timeString) + minutesToAdd;
//         return this.minutesToTime(totalMinutes);
//     }
//      formatDateForUser(date: Date): string {
//         const options: Intl.DateTimeFormatOptions = {
//             weekday: 'long',
//             day: 'numeric',
//             month: 'long'
//         };
//         return date.toLocaleDateString('ru-RU', options);
//     }
//
// }
// function formatTimeForUser(timeString: string): string {
//     return timeString.slice(0, 5);
// }
//
//
