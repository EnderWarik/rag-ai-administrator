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

    async getStaffServicesSlots(companyId: number, staffId: number, serviceIds: Array<number>, start_from_date?: string, days_to_find?: number): Promise<IApiResponse<IStaffSlots>> {

        const data = {
            yclients_service_ids: serviceIds,
        }

        // @ts-ignore
        if(start_from_date) data.start_from_date = start_from_date;
        // @ts-ignore
        if(days_to_find) data.days_to_find = days_to_find;

        return this.makeRequest<IStaffSlots>({
            method: 'POST',
            url: `/api/v1/companies/${companyId}/staff/${staffId}/slots`,
            data: data
        });
    }

    async bookRecord(companyId: number, bookingData: IBookingRequest): Promise<IApiResponse<IBookingResponse>> {
        return this.makeRequest<IBookingResponse>({
            method: 'POST',
            url: `/api/v1/companies/${companyId}/book-record`,
            data: bookingData
        });
    }

    // 7. Получение записей на день
    async getRecordsByDate(companyId: string, date: string): Promise<IApiResponse<IRecord[]>> {
        return this.makeRequest<IRecord[]>({
            method: 'GET',
            url: `/api/v1/companies/${companyId}/records?date=${date}`
        });
    }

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
    async deleteRecord(companyId: bigint, recordId: bigint): Promise<IApiResponse<{ message: string }>> {
        return this.makeRequest<{ message: string }>({
            method: 'DELETE',
            url: `/api/v1/companies/${companyId}/records/${recordId}/delete`
        });
    }

    // 10. Обновление записи
    async checkRescheduleAvailability(
        companyId: number,
        recordId: string,
        new_datetime: string
    ): Promise<IApiResponse<IRescheduleCheckResponse>> {
        return this.makeRequest<IRescheduleCheckResponse>({
            method: 'POST',
            url: `/api/v1/companies/${companyId}/records/${recordId}/check-reschedule`,
            data: {
                new_datetime
            }
        });
    }

// Перенос записи
    async rescheduleRecord(
        companyId: number,
        recordId: string,
        rescheduleData: IRescheduleRequest
    ): Promise<IApiResponse<IRescheduleResponse>> {
        return this.makeRequest<IRescheduleResponse>({
            method: 'PUT',
            url: `/api/v1/companies/${companyId}/records/${recordId}/reschedule`,
            data: rescheduleData
        });
    }


}

interface IBookingRequest {
    phone: string;
    fullname: string;
    email: string;
    service_ids: number[];
    staff_id: string;
    datetime: string; // ISO format: "2025-06-22T15:25:00+03:00"
    comment?: string;
}

interface IBookingResponse {
    record_id: string | number;
    client_id: string | number;
    appointment_id?: string | number;
    datetime: string;
    staff_id: string;
    total_cost?: number;
    message?: string;
    branch: any,
    staff: any,
    services: Array<any>,
    total_price: number,
    total_duration: number,
}

// Добавь в конец файла YadminApiClient.ts:

interface IRescheduleRequest {
    new_datetime: string; // ISO format: "2025-08-14T11:15:00+03:00"
    comment?: string;
}

interface IRescheduleCheckResponse {
    available_slots: {
        requested_date: string,
        requested_date_available: string,
        available_days: Array<IStaffSlots>
    }
    requested_datetime: string;
}

interface IRescheduleResponse {
    message: string;
    record_id?: string | number;
    new_datetime?: string;
}

export default YadminApiClient;