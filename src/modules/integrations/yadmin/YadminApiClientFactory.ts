import {IYclientsApiClientConfig} from "@/modules/integrations/yadmin/interfaces";
import YadminApiClient from "@/modules/integrations/yadmin/YadminApiClient";

export class YadminApiClientFactory {
    static create(config: IYclientsApiClientConfig): YadminApiClient {
        return new YadminApiClient(config);
    }

    static createWithDefaults(baseURL: string, apiKey?: string): YadminApiClient {
        return new YadminApiClient({
            baseURL,
            apiKey,
            timeout: 10000,
            retries: 3
        });
    }
}