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
exports.YadminApiClient = void 0;
const axios_1 = __importDefault(require("axios"));
class YadminApiClient {
    constructor(config) {
        this.config = Object.assign({ timeout: 10000, retries: 3 }, config);
        this.client = axios_1.default.create({
            baseURL: this.config.baseURL,
            timeout: this.config.timeout,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.config.apiKey}`
            }
        });
        this.setupRetryInterceptor();
    }
    setupRetryInterceptor() {
        this.client.interceptors.response.use((response) => response, (error) => __awaiter(this, void 0, void 0, function* () {
            const config = error.config;
            if (!config || !config.retry) {
                config.retry = 0;
            }
            if (config.retry < (this.config.retries || 3) && this.shouldRetry(error)) {
                config.retry++;
                yield this.delay(1000 * config.retry);
                return this.client(config);
            }
            return Promise.reject(error);
        }));
    }
    shouldRetry(error) {
        return (error.code === 'ECONNABORTED' ||
            error.code === 'ENOTFOUND' ||
            (error.response && error.response.status >= 500) ||
            (error.response && error.response.status === 429));
    }
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    makeRequest(config) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            try {
                const response = yield this.client(config);
                return response.data;
            }
            catch (error) {
                console.error('API Request Error:', error.message);
                if (error.response) {
                    return {
                        data: [],
                        success: false,
                        error: ((_a = error.response.data) === null || _a === void 0 ? void 0 : _a.error) || error.response.statusText
                    };
                }
                return {
                    data: [],
                    success: false,
                    error: error.message || 'Network error'
                };
            }
        });
    }
    // 1. Получение списка филиалов
    getCompanies() {
        return __awaiter(this, void 0, void 0, function* () {
            return this.makeRequest({
                method: 'GET',
                url: '/api/v1/companies'
            });
        });
    }
    getServiceCategories(companyId) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.makeRequest({
                method: 'GET',
                url: `/api/v1/companies/${companyId}/categories`
            });
        });
    }
    getServices(companyId, categoryId) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.makeRequest({
                method: 'GET',
                url: `/api/v1/companies/${companyId}/categories/${categoryId}/services`
            });
        });
    }
    getStaffByServices(companyId, yclientsServiceIds) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.makeRequest({
                method: 'POST',
                url: `/api/v1/companies/${companyId}/services/staff`,
                data: {
                    yclients_service_ids: yclientsServiceIds
                }
            });
        });
    }
    getStaffWorkingDays(companyId, staffId, serviceIds, month, year) {
        return __awaiter(this, void 0, void 0, function* () {
            const params = new URLSearchParams();
            if (month)
                params.append('month', month.toString());
            if (year)
                params.append('year', year.toString());
            return this.makeRequest({
                method: 'POST',
                url: `/api/v1/companies/${companyId}/staff/${staffId}/working-days?${params.toString()}`,
                data: {
                    yclients_service_ids: serviceIds
                }
            });
        });
    }
    getStaffServicesSlots(companyId, staffId, serviceIds, start_from_date, days_to_find) {
        return __awaiter(this, void 0, void 0, function* () {
            const data = {
                yclients_service_ids: serviceIds,
            };
            // @ts-ignore
            if (start_from_date)
                data.start_from_date = start_from_date;
            // @ts-ignore
            if (days_to_find)
                data.days_to_find = days_to_find;
            return this.makeRequest({
                method: 'POST',
                url: `/api/v1/companies/${companyId}/staff/${staffId}/slots`,
                data: data
            });
        });
    }
    // 6. Получение свободных слотов
    getAvailableSlots(companyId, staffId, date, serviceId) {
        return __awaiter(this, void 0, void 0, function* () {
            const params = new URLSearchParams({
                date: date
            });
            if (serviceId) {
                params.append('service_id', serviceId);
            }
            return this.makeRequest({
                method: 'GET',
                url: `/api/v1/companies/${companyId}/staff/${staffId}/slots?${params.toString()}`
            });
        });
    }
    // 7. Получение записей на день
    getRecordsByDate(companyId, date) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.makeRequest({
                method: 'GET',
                url: `/api/v1/companies/${companyId}/records?date=${date}`
            });
        });
    }
    // 8. Получение записей клиента по телефону
    getClientRecords(phone_1) {
        return __awaiter(this, arguments, void 0, function* (phone, page = 1, limit = 20) {
            return this.makeRequest({
                method: 'GET',
                url: `/api/v1/clients/records?phone=${encodeURIComponent(phone)}&page=${page}&limit=${limit}`
            });
        });
    }
    // 9. Удаление записи
    deleteRecord(recordId) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.makeRequest({
                method: 'DELETE',
                url: `/api/v1/records/${recordId}`
            });
        });
    }
    // 10. Обновление записи
    updateRecord(recordId, updateData) {
        return __awaiter(this, void 0, void 0, function* () {
            return this.makeRequest({
                method: 'PUT',
                url: `/api/v1/records/${recordId}`,
                data: updateData
            });
        });
    }
    // Дополнительные утилитарные методы
    // Поиск услуг по названию
    searchServices(companyId, query) {
        return __awaiter(this, void 0, void 0, function* () {
            const categoriesResponse = yield this.getServiceCategories(companyId);
            if (!categoriesResponse.success || !categoriesResponse.data) {
                return [];
            }
            const allServices = [];
            for (const category of categoriesResponse.data) {
                const servicesResponse = yield this.getServices(companyId, category.yclients_id);
                if (servicesResponse.success && servicesResponse.data) {
                    const filteredServices = servicesResponse.data.filter(service => service.title.toLowerCase().includes(query.toLowerCase()) ||
                        (service.booking_title && service.booking_title.toLowerCase().includes(query.toLowerCase())));
                    allServices.push(...filteredServices);
                }
            }
            return allServices;
        });
    }
}
exports.YadminApiClient = YadminApiClient;
exports.default = YadminApiClient;
