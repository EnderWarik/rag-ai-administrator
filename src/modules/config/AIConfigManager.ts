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

    constructor(configPath: string) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.configPath = configPath;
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

            // this.logger.debug("Конфигурация загружена", config);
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

        config.systemPrompt += branches
        return config;
    }

}

const branches = `
# ФИЛИАЛЫ CHERRY TOWN

## Филиал 1: Спортивная (ID: 490462) - ОСНОВНОЙ
- Название: Cherry Town Спортивная
- Адрес: ул. Доватора, 6/6 корпус 8, м. Спортивная
- Телефон: +7 985 939-54-07
- Режим работы: Ежедневно 10:00-22:00


## Филиал 2: Семёновская (ID: 490480)
- Название: Cherry Town Семёновская
- Адрес: Семеновская пл., 7к.17а, м. Семёновская
- Телефон: +7 985 939-54-07
- Режим работы: Ежедневно 09:00-21:00

## Филиал 3: ВДНХ (ID: 307277)
- Название: Cherry Town ВДНХ
- Адрес: Звёздный бул., 10 строение 1, м. ВДНХ
- Телефон: +7 985 939-54-07
- Режим работы: Ежедневно 09:00-21:00

## Филиал 4: Пушкинская (ID: 1081321)
- Название: Cherry Town Пушкинская
- Адрес: Малый Палашёвский переулок, 6, м. Пушкинская/Чеховская/Тверская
- Телефон: +7 985 939-54-07
- Режим работы: 10:00-22:00

`