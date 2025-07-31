"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoggerFactory = void 0;
const LoggerAdminNotifier_1 = require("../../modules/logger/LoggerAdminNotifier");
const Logger_1 = require("../../modules/logger/Logger");
const LogLevelEnum_1 = require("../../modules/logger/enums/LogLevelEnum");
const process = __importStar(require("node:process"));
class LoggerFactory {
    static setAdminService(adminService) {
        this.adminService = adminService;
    }
    static create(serviceName) {
        const config = this.getConfig(serviceName);
        if (this.isAdminErrorNotifierEnable) {
            return new LoggerAdminNotifier_1.LoggerAdminNotifier(config, () => this.adminService);
        }
        return new Logger_1.Logger(config);
    }
    static getConfig(serviceName) {
        const level = this.getLogLevelFromEnv();
        const environment = process.env.NODE_ENV || 'development';
        const version = process.env.APP_VERSION;
        return {
            level: level,
            service: serviceName, // Исправлено: передаем serviceName
            version: version,
            environment: environment,
            enableColors: true
        };
    }
    static getLogLevelFromEnv() {
        var _a;
        const envLevel = (_a = process.env.LOG_LEVEL) === null || _a === void 0 ? void 0 : _a.toUpperCase();
        switch (envLevel) {
            case 'ERROR':
                return LogLevelEnum_1.LogLevelEnum.ERROR;
            case 'WARN':
                return LogLevelEnum_1.LogLevelEnum.WARN;
            case 'INFO':
                return LogLevelEnum_1.LogLevelEnum.INFO;
            case 'DEBUG':
                return LogLevelEnum_1.LogLevelEnum.DEBUG;
            default:
                return LogLevelEnum_1.LogLevelEnum.INFO;
        }
    }
}
exports.LoggerFactory = LoggerFactory;
LoggerFactory.adminService = null;
LoggerFactory.isAdminErrorNotifierEnable = process.env.ADMIN_ERROR_NOTIFIER_ENABLE === "true";
