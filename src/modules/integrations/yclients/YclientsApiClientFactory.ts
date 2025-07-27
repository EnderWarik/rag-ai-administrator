import {IYclientsApiClientConfig} from "@/modules/integrations/yclients/interfaces";
import YclientsApiClient from "@/modules/integrations/yclients/YclientsApiClient";

export class YclientsApiClientFactory {
    static create(config: IYclientsApiClientConfig): YclientsApiClient {
        return new YclientsApiClient(config);
    }

    static createWithDefaults(baseURL: string, apiKey?: string): YclientsApiClient {
        return new YclientsApiClient({
            baseURL,
            apiKey,
            timeout: 10000,
            retries: 3
        });
    }
}