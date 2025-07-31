"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.YadminApiClientFactory = void 0;
const YadminApiClient_1 = __importDefault(require("../../../modules/integrations/yadmin/YadminApiClient"));
class YadminApiClientFactory {
    static create(config) {
        return new YadminApiClient_1.default(config);
    }
    static createWithDefaults(baseURL, apiKey) {
        return new YadminApiClient_1.default({
            baseURL,
            apiKey,
            timeout: 10000,
            retries: 3
        });
    }
}
exports.YadminApiClientFactory = YadminApiClientFactory;
