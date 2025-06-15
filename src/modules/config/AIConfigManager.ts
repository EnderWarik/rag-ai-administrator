import {Logger} from "@/modules/logger/Logger";
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {
    DEFAULT_MODEL_CONTEXT_WINDOW,
    DEFAULT_MODEL_MAX_TOKENS,
    DEFAULT_MODEL_TEMPERATURE
} from "@/modules/config/constants";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export class AIConfigManager {
    private logger: Logger;
    private config: IAIConfig;
    private configPath: string;

    constructor(configPath: string | undefined) {
        this.logger = LoggerFactory.createWithAdminNotifier("AIConfigManager");
        this.configPath = configPath || "./ai-config.yaml";
        this.config = this.loadConfig();

    }

    public getConfig(): IAIConfig {
        return this.config;
    }

    private loadConfig(): IAIConfig {
        try {
            const configFile = fs.readFileSync(this.configPath, 'utf8');
            const ext = path.extname(this.configPath);

            let config: IAIConfig;
            if (ext === '.yaml' || ext === '.yml') {
                config = yaml.load(configFile) as IAIConfig;
            } else {
                config = JSON.parse(configFile);
            }

            this.logger.debug("Конфигурация загружена", config);
            this.logger.info("Конфигурация успешно загружена");
            return this.validateConfig(config);
        } catch (error) {
            this.logger.error("Ошибка загрузки конфигурации", error as Error);
            throw error
        }
    }

    private validateConfig(config: IAIConfig): IAIConfig {
        if (!config.model || !config.model.name) {
            throw new Error("Модель должна быть указана в конфигурации");
        }

        //todo: уточнить по кол-ву токенам
        config.model.temperature = config.model.temperature ?? DEFAULT_MODEL_TEMPERATURE;
        config.model.maxTokens = config.model.maxTokens ?? DEFAULT_MODEL_MAX_TOKENS;

        //todo: уточнить по contextWindow
        if (config.instructions) {
            config.instructions.contextWindow = config.instructions.contextWindow ?? DEFAULT_MODEL_CONTEXT_WINDOW;
        }

        return config;
    }


}
