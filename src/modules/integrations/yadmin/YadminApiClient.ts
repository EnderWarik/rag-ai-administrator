import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import {
    IApiResponse,
    ICompany, IRecord, IRecordsResponse, IService,
    IServiceCategory, IServiceStaff, IStaffSlots, ITimeSlot, IUpdateRecordData, IWorkingDays,
    IYclientsApiClientConfig
} from "@/modules/integrations/yadmin/interfaces";

export class YadminApiClient {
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
                    data: [],
                    success: false,
                    error: error.response.data?.error || error.response.statusText
                };
            }

            return {
                data: [],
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

    async getServiceCategories(companyId: number): Promise<IApiResponse<IServiceCategory[]>> {
        return this.makeRequest<IServiceCategory[]>({
            method: 'GET',
            url: `/api/v1/companies/${companyId}/categories`
        });
    }

    async getServices(companyId: number, categoryId: number): Promise<IApiResponse<IService[]>> {
        return this.makeRequest<IService[]>({
            method: 'GET',
            url: `/api/v1/companies/${companyId}/categories/${categoryId}/services`
        });
    }

    async getStaffByServices(companyId: number, yclientsServiceIds: number[]): Promise<IApiResponse<IServiceStaff[]>> {
        return this.makeRequest<IServiceStaff[]>({
            method: 'POST',
            url: `/api/v1/companies/${companyId}/services/staff`,
            data: {
                yclients_service_ids: yclientsServiceIds
            }
        });
    }

    async getStaffWorkingDays(companyId: number, staffId: number, serviceIds: Array<number>, month?: number, year?: number): Promise<IApiResponse<IWorkingDays>> {
        const params = new URLSearchParams();
        if (month) params.append('month', month.toString());
        if (year) params.append('year', year.toString());

        return this.makeRequest<IWorkingDays>({
            method: 'POST',
            url: `/api/v1/companies/${companyId}/staff/${staffId}/working-days?${params.toString()}`,
            data: {
                yclients_service_ids: serviceIds
            }
        });
    }

    async getStaffServicesSlots(companyId: number, staffId: number, serviceIds: Array<number>): Promise<IApiResponse<IStaffSlots>> {
        return this.makeRequest<IStaffSlots>({
            method: 'POST',
            url: `/api/v1/companies/${companyId}/staff/${staffId}/slots`,
            data: {
                yclients_service_ids: serviceIds
            }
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
    async searchServices(companyId: number, query: string): Promise<IService[]> {
        const categoriesResponse = await this.getServiceCategories(companyId);
        if (!categoriesResponse.success || !categoriesResponse.data) {
            return [];
        }

        const allServices: IService[] = [];

        for (const category of categoriesResponse.data) {
            const servicesResponse = await this.getServices(companyId, category.yclients_id);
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

}

export default YadminApiClient;