"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class PromptGenerator {
    constructor(config) {
        this.config = config;
        // this.dataInfo = dataInfo;
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
    }
    generateEnhancedSystemPrompt() {
        let enhancedPrompt = this.config.systemPrompt || '';
        // @ts-ignore
        // if(this.dataInfo) enhancedPrompt += this.prepareDataInfo(this.dataInfo)
        if (!this.config.functions || this.config.functions.length === 0) {
            return enhancedPrompt;
        }
        enhancedPrompt += '\n\n# ДОСТУПНЫЕ ФУНКЦИИ\n\n';
        enhancedPrompt += 'У тебя есть доступ к следующим функциям. ОБЯЗАТЕЛЬНО используй их когда это необходимо:\n\n';
        for (const func of this.config.functions) {
            if (!func.enabled)
                continue;
            enhancedPrompt += this.generateFunctionPromptSection(func);
        }
        enhancedPrompt += this.generateFunctionUsageRules();
        this.logger.debug(enhancedPrompt);
        return enhancedPrompt;
    }
    generateFunctionPromptSection(func) {
        var _a;
        let section = `## ${func.name}\n`;
        section += `**Описание:** ${func.description}\n\n`;
        if (((_a = func.parameters) === null || _a === void 0 ? void 0 : _a.length) > 0) {
            section += '**Параметры:**\n';
            for (const param of func.parameters) {
                const required = param.required ? '(обязательный)' : '(необязательный)';
                const enumInfo = param.enum ? ` | Возможные значения: ${param.enum.join(', ')}` : '';
                const defaultInfo = param.default !== undefined ? ` | По умолчанию: ${param.default}` : '';
                section += `- \`${param.name}\` (${param.type}) ${required}: ${param.description}${enumInfo}${defaultInfo}\n`;
            }
            section += '\n';
        }
        if (func.conditions && func.conditions.length > 0) {
            section += '**Когда использовать:**\n';
            for (const condition of func.conditions) {
                section += this.generateConditionDescription(condition);
            }
            section += '\n';
        }
        if (func.examples && func.examples.length > 0) {
            section += '**Примеры использования:**\n';
            for (const example of func.examples) {
                section += `- "${example}"\n`;
            }
            section += '\n';
        }
        section += '---\n\n';
        return section;
    }
    prepareDataInfo(branches) {
        let result = "**ДОСТУПНЫЕ ФИЛИАЛЫ**\n";
        for (const [index, branch] of branches.entries()) {
            result += `Филиал ID ${branch.yclients_id}\n`;
            result += `- Адресс: ${branch.city} ${branch.address}\n`;
            result += `- Режим работы: ${branch.schedule}\n\n`;
        }
        return result;
    }
    generateConditionDescription(condition) {
        switch (condition.type) {
            case 'keyword':
                const keywords = Array.isArray(condition.value) ? condition.value.join(', ') : condition.value;
                return `- Когда пользователь использует ключевые слова: ${keywords}\n`;
            case 'intent':
                const intents = Array.isArray(condition.value) ? condition.value.join(', ') : condition.value;
                return `- Когда пользователь выражает намерение: ${intents}\n`;
            case 'regex':
                return `- Когда сообщение соответствует шаблону: ${condition.value}\n`;
            case 'custom':
                return `- ${condition.value}\n`;
            default:
                return `- При выполнении условия типа: ${condition.type}\n`;
        }
    }
    generateFunctionUsageRules() {
        return `
# ПРАВИЛА ИСПОЛЬЗОВАНИЯ ФУНКЦИЙ

1. **ВСЕГДА используй функции** для получения актуальной информации
2. **НЕ придумывай данные** - если есть соответствующая функция, используй её
3. **Проверяй условия** - используй функции только когда это уместно
4. **Обрабатывай ошибки** - если функция вернула ошибку, объясни это пользователю
5. **Комбинируй функции** - при необходимости можешь вызывать несколько функций подряд
`;
    }
}
exports.default = PromptGenerator;
