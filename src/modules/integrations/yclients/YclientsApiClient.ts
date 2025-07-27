import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import {
    IApiResponse,
    ICompany, IRecord, IRecordsResponse, IService,
    IServiceCategory, IServiceStaff, ITimeSlot, IUpdateRecordData, IWorkingDays,
    IYclientsApiClientConfig
} from "@/modules/integrations/yclients/interfaces";

export class YclientsApiClient {
    private client: AxiosInstance;
    private config: IYclientsApiClientConfig;

    constructor(config: IYclientsApiClientConfig) {
        this.config = {
            timeout: 10000,
            retries: 3,
            ...config
        };

        this.client = axios.create({
            baseURL: this.config.baseURL,
            timeout: this.config.timeout,
            headers: {
                'Content-Type': 'application/json',
             'Authorization': `Bearer ${this.config.apiKey}`
            }
        });

        this.setupRetryInterceptor();
    }

    private setupRetryInterceptor(): void {
        this.client.interceptors.response.use(
            (response) => response,
            async (error) => {
                const config = error.config;

                if (!config || !config.retry) {
                    config.retry = 0;
                }

                if (config.retry < (this.config.retries || 3) && this.shouldRetry(error)) {
                    config.retry++;
                    await this.delay(1000 * config.retry);
                    return this.client(config);
                }

                return Promise.reject(error);
            }
        );
    }

    private shouldRetry(error: any): boolean {
        return (
            error.code === 'ECONNABORTED' ||
            error.code === 'ENOTFOUND' ||
            (error.response && error.response.status >= 500) ||
            (error.response && error.response.status === 429)
        );
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private async makeRequest<T>(config: AxiosRequestConfig): Promise<IApiResponse<T>> {
        try {
            const response = await this.client(config);
            return response.data;
        } catch (error: any) {
            console.error('API Request Error:', error.message);

            if (error.response) {
                return {
                    success: false,
                    error: error.response.data?.error || error.response.statusText
                };
            }

            return {
                success: false,
                error: error.message || 'Network error'
            };
        }
    }

    // 1. Получение списка филиалов
    async getCompanies(): Promise<IApiResponse<ICompany[]>> {
        return this.makeRequest<ICompany[]>({
            method: 'GET',
            url: '/api/v1/companies'
        });
    }

    async getServiceCategories(companyId: string): Promise<IApiResponse<IServiceCategory[]>> {
        return this.makeRequest<IServiceCategory[]>({
            method: 'GET',
            url: `/api/v1/companies/${companyId}/categories`
        });
    }

    async getServices(companyId: string, categoryId: string): Promise<IApiResponse<IService[]>> {
        return this.makeRequest<IService[]>({
            method: 'GET',
            url: `/api/v1/companies/${companyId}/categories/${categoryId}/services`
        });
    }

    // 4. Получение мастеров для услуги
    async getServiceStaff(serviceId: string): Promise<IApiResponse<IServiceStaff[]>> {
        return this.makeRequest<IServiceStaff[]>({
            method: 'GET',
            url: `/api/v1/services/${serviceId}/staff`
        });
    }

    // 5. Получение рабочих дней мастера
    async getStaffWorkingDays(staffId: string, month?: number, year?: number): Promise<IApiResponse<IWorkingDays>> {
        const params = new URLSearchParams();
        if (month) params.append('month', month.toString());
        if (year) params.append('year', year.toString());

        return this.makeRequest<IWorkingDays>({
            method: 'GET',
            url: `/api/v1/staff/${staffId}/working-days?${params.toString()}`
        });
    }

    // 6. Получение свободных слотов
    async getAvailableSlots(
        companyId: string,
        staffId: string,
        date: string,
        serviceId?: string
    ): Promise<IApiResponse<ITimeSlot[]>> {
        const params = new URLSearchParams({
            date: date
        });

        if (serviceId) {
            params.append('service_id', serviceId);
        }

        return this.makeRequest<ITimeSlot[]>({
            method: 'GET',
            url: `/api/v1/companies/${companyId}/staff/${staffId}/slots?${params.toString()}`
        });
    }

    // 7. Получение записей на день
    async getRecordsByDate(companyId: string, date: string): Promise<IApiResponse<IRecord[]>> {
        return this.makeRequest<IRecord[]>({
            method: 'GET',
            url: `/api/v1/companies/${companyId}/records?date=${date}`
        });
    }

    // 8. Получение записей клиента по телефону
    async getClientRecords(
        phone: string,
        page: number = 1,
        limit: number = 20
    ): Promise<IApiResponse<IRecordsResponse>> {
        return this.makeRequest<IRecordsResponse>({
            method: 'GET',
            url: `/api/v1/clients/records?phone=${encodeURIComponent(phone)}&page=${page}&limit=${limit}`
        });
    }

    // 9. Удаление записи
    async deleteRecord(recordId: string): Promise<IApiResponse<{ message: string }>> {
        return this.makeRequest<{ message: string }>({
            method: 'DELETE',
            url: `/api/v1/records/${recordId}`
        });
    }

    // 10. Обновление записи
    async updateRecord(recordId: string, updateData: IUpdateRecordData): Promise<IApiResponse<{ message: string }>> {
        return this.makeRequest<{ message: string }>({
            method: 'PUT',
            url: `/api/v1/records/${recordId}`,
            data: updateData
        });
    }

    // Дополнительные утилитарные методы

    // Поиск услуг по названию
    async searchServices(companyId: string, query: string): Promise<IService[]> {
        const categoriesResponse = await this.getServiceCategories(companyId);
        if (!categoriesResponse.success || !categoriesResponse.data) {
            return [];
        }

        const allServices: IService[] = [];

        for (const category of categoriesResponse.data) {
            const servicesResponse = await this.getServices(companyId, category.id);
            if (servicesResponse.success && servicesResponse.data) {
                const filteredServices = servicesResponse.data.filter(service =>
                    service.title.toLowerCase().includes(query.toLowerCase()) ||
                    (service.booking_title && service.booking_title.toLowerCase().includes(query.toLowerCase()))
                );
                allServices.push(...filteredServices);
            }
        }

        return allServices;
    }

    // Получение полной информации о мастере
    async getStaffFullInfo(serviceId: string, staffId: string, month?: number, year?: number) {
        const [staffResponse, workingDaysResponse] = await Promise.all([
            this.getServiceStaff(serviceId),
            this.getStaffWorkingDays(staffId, month, year)
        ]);

        const staff = staffResponse.data?.find(s => s.id === staffId);

        return {
            staff,
            workingDays: workingDaysResponse.data,
            success: staffResponse.success && workingDaysResponse.success
        };
    }

    // Проверка доступности мастера на дату
    async isStaffAvailable(
        companyId: string,
        staffId: string,
        date: string,
        serviceId?: string
    ): Promise<boolean> {
        const slotsResponse = await this.getAvailableSlots(companyId, staffId, date, serviceId);
        return slotsResponse.success && (slotsResponse.data?.length || 0) > 0;
    }

    // Получение статистики клиента
    async getClientStats(phone: string): Promise<{
        totalRecords: number;
        totalSpent: number;
        avgSpentPerVisit: number;
        lastVisit?: string;
        favoriteServices: { [service: string]: number };
    }> {
        const recordsResponse = await this.getClientRecords(phone, 1, 100);

        if (!recordsResponse.success || !recordsResponse.data) {
            return {
                totalRecords: 0,
                totalSpent: 0,
                avgSpentPerVisit: 0,
                favoriteServices: {}
            };
        }

        const records = recordsResponse.data.records;
        const totalRecords = records.length;

        let totalSpent = 0;
        const favoriteServices: { [service: string]: number } = {};
        let lastVisit = '';

        records.forEach(record => {
            // Считаем общую стоимость
            record.services.forEach(service => {
                const cost = service.cost || 0;
                const discount = service.discount || 0;
                const amount = service.amount || 1;
                totalSpent += (cost * amount * (100 - discount) / 100);

                // Считаем популярные услуги
                favoriteServices[service.title] = (favoriteServices[service.title] || 0) + 1;
            });

            // Находим последний визит
            if (!lastVisit || new Date(record.date) > new Date(lastVisit)) {
                lastVisit = record.date;
            }
        });

        return {
            totalRecords,
            totalSpent: Math.round(totalSpent * 100) / 100,
            avgSpentPerVisit: totalRecords > 0 ? Math.round((totalSpent / totalRecords) * 100) / 100 : 0,
            lastVisit,
            favoriteServices
        };
    }

    // Batch операции для получения данных нескольких филиалов
    async getMultipleCompaniesData(companyIds: string[]): Promise<{
        [companyId: string]: {
            company?: ICompany;
            categories?: IServiceCategory[];
            error?: string;
        }
    }> {
        const companiesResponse = await this.getCompanies();
        const companies = companiesResponse.data || [];

        const results: any = {};

        for (const companyId of companyIds) {
            const company = companies.find(c => c.id === companyId);
            if (!company) {
                results[companyId] = { error: 'Company not found' };
                continue;
            }

            const categoriesResponse = await this.getServiceCategories(companyId);

            results[companyId] = {
                company,
                categories: categoriesResponse.data,
                ...(categoriesResponse.error && { error: categoriesResponse.error })
            };
        }

        return results;
    }
}

export default YclientsApiClient;