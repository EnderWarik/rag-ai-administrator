export interface ICompany {
    id?: string;
    yclients_id: string;
    title: string;
    city?: string;
    address?: string;
    schedule?: string;
    phone?: string;
}

export interface IServiceCategory {
    yclients_id: number;
    title: string;
    booking_title?: string;
    sex: number;
}

export interface IService {
    yclients_id: number;
    yclients_category_id: number;
    title: string;
    booking_title?: string;
    price_min?: number;
    price_max?: number;
    duration?: number;
    comment?: string;
    active: boolean;
    is_online: boolean;
}

// export interface IServiceStaff {
//     id: string;
//     name: string;
//     specialization?: string;
//     rating: number;
//     seance_length?: number;
//     price_min?: number;
//     price_max?: number;
// }


export interface IServiceStaff {
    yclients_id: number;
    name: string;
    specialization: string;
    rating: number;
    services: IService[];
}

export interface IWorkingDays {
    working_days: { [month: string]: number[] };
}

export interface IStaffSlots {
  date: string,
    weekday_name: string,
    earliest_slot: string,
    latest_slot: string,
    time_periods: Array<string>
}


export interface ITimeSlot {
    time: string;
    seance_length: number;
    sum_length: number;
    datetime: string;
}

export interface IRecordClient {
    name: string;
    surname?: string;
    phone?: string;
}

export interface IRecordStaff {
    name: string;
    specialization?: string;
}

export interface IRecordService {
    title: string;
    cost?: number;
    discount: number;
    amount: number;
}

export interface RecordCompany {
    title: string;
    address?: string;
}

export interface IRecord {
    id: string;
    staff_id: string;
    client_id: string;
    date: string;
    datetime: string;
    comment?: string;
    online: boolean;
    seance_length?: number;
    client: IRecordClient;
    staff: IRecordStaff;
    services: IRecordService[];
    company?: RecordCompany;
}

export interface IRecordsResponse {
    records: {
        id: string;
        company_id: string;
        staff_id: string;
        date: string; // ISO строка
        datetime: string; // ISO строка
        comment: string | null;
        online: boolean;
        seance_length: number;
        company: {
            title: string;
            address: string;
        };
        staff: {
            name: string;
            specialization: string;
        };
        services: {
            title: string;
            cost: number;
            discount: number;
            amount: number;
        }[];
    }[];
}

export interface IUpdateRecordData {
    staff_id?: string;
    date?: string;
    datetime?: string;
    comment?: string;
    seance_length?: number;
    services?: Array<{
        service_id: string;
        title: string;
        cost?: number;
        cost_per_unit?: number;
        discount?: number;
        amount?: number;
    }>;
}

export interface IApiResponse<T> {
    success: boolean;
    data: T | [];
    error?: string;
    message?: string;
}

export interface IYclientsApiClientConfig {
    baseURL: string;
    timeout?: number;
    apiKey?: string;
    retries?: number;
}
