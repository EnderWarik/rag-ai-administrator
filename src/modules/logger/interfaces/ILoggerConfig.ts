import {LogLevelEnum} from "@/modules/logger/enums/LogLevelEnum";

export interface ILoggerConfig {
    level: LogLevelEnum;
    service: string;
    version?: string;
    environment?: string;
    enableColors?: boolean;
}