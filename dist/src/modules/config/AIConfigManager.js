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
exports.AIConfigManager = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const yaml = __importStar(require("js-yaml"));
const constants_1 = require("../../modules/config/constants");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class AIConfigManager {
    constructor(configPath) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.configPath = configPath;
        this.config = this.loadConfig();
    }
    getConfig() {
        return this.config;
    }
    loadConfig() {
        try {
            const configFile = fs.readFileSync(this.configPath, 'utf8');
            const ext = path.extname(this.configPath);
            let config;
            if (ext === '.yaml' || ext === '.yml') {
                config = yaml.load(configFile);
            }
            else {
                config = JSON.parse(configFile);
            }
            // this.logger.debug("Конфигурация загружена", config);
            this.logger.info("Конфигурация успешно загружена");
            return this.validateConfig(config);
        }
        catch (error) {
            this.logger.error("Ошибка загрузки конфигурации", error);
            throw error;
        }
    }
    validateConfig(config) {
        var _a, _b, _c;
        if (!config.model || !config.model.name) {
            throw new Error("Модель должна быть указана в конфигурации");
        }
        //todo: уточнить по кол-ву токенам
        config.model.temperature = (_a = config.model.temperature) !== null && _a !== void 0 ? _a : constants_1.DEFAULT_MODEL_TEMPERATURE;
        config.model.maxTokens = (_b = config.model.maxTokens) !== null && _b !== void 0 ? _b : constants_1.DEFAULT_MODEL_MAX_TOKENS;
        //todo: уточнить по contextWindow
        if (config.instructions) {
            config.instructions.contextWindow = (_c = config.instructions.contextWindow) !== null && _c !== void 0 ? _c : constants_1.DEFAULT_MODEL_CONTEXT_WINDOW;
        }
        return config;
    }
}
exports.AIConfigManager = AIConfigManager;
