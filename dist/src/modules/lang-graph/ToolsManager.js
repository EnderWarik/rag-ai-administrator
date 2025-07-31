"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
const zod_1 = require("zod");
const tools_1 = require("@langchain/core/tools");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
class ToolsManager {
    // //todo: проверить, чтобы не перекликалось с другими юзерамм
    // private currentContext: EnhancedState;
    constructor(config) {
        this.functionHandlers = new Map();
        this.functionTools = new Map();
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.config = config;
        this.initializeFunctionTools();
    }
    executeFunction(functionName, parameters, context) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            const funcConfig = (_a = this.config.functions) === null || _a === void 0 ? void 0 : _a.find(f => f.name === functionName);
            if (!funcConfig) {
                throw new Error(`Функция ${functionName} не найдена в конфигурации`);
            }
            const handler = this.functionHandlers.get(funcConfig.name);
            if (!handler) {
                this.logger.warn(`Обработчик для функции ${functionName} не найден`);
                return {
                    error: `Функция ${functionName} не реализована`,
                    mockResponse: true
                };
            }
            try {
                this.logger.debug(`Выполнение функции ${functionName}`, { parameters });
                const result = yield handler(context, parameters);
                this.logger.debug(`Функция ${functionName} выполнена успешно`, { result });
                return result;
            }
            catch (error) {
                this.logger.error(`Ошибка выполнения функции ${functionName}`, error);
                throw error;
            }
        });
    }
    registerFunctionHandlers(handlers) {
        for (const [name, handler] of Object.entries(handlers)) {
            this.registerFunctionHandler(name, handler);
        }
    }
    registerFunctionHandler(name, handler) {
        this.functionHandlers.set(name, handler);
        this.logger.debug(`Зарегистрирован обработчик функции: ${name}`);
    }
    getFunctionTools() {
        return Array.from(this.functionTools.values());
    }
    // public setCurrentContext(context: EnhancedState): void {
    //     this.currentContext = context;
    // }
    initializeFunctionTools() {
        if (!this.config.functions)
            return;
        for (const funcConfig of this.config.functions) {
            if (!funcConfig.enabled)
                continue;
            const schemaFields = {};
            if (funcConfig.parameters && funcConfig.parameters.length > 0) {
                for (const param of funcConfig.parameters) {
                    let zodType;
                    switch (param.type) {
                        case 'string':
                            zodType = zod_1.z.string();
                            if (param.format === 'phone') {
                                zodType = zodType.regex(/^\+?[0-9]{10,15}$/);
                            }
                            else if (param.format === 'email') {
                                zodType = zodType.email();
                            }
                            break;
                        case 'number':
                            zodType = zod_1.z.number();
                            break;
                        case 'boolean':
                            zodType = zod_1.z.boolean();
                            break;
                        case 'array':
                            zodType = zod_1.z.array(zod_1.z.any());
                            break;
                        case 'object':
                            zodType = zod_1.z.object({});
                            break;
                        default:
                            zodType = zod_1.z.any();
                    }
                    if (param.description) {
                        zodType = zodType.describe(param.description);
                    }
                    if (param.enum && param.enum.length > 0) {
                        zodType = zod_1.z.enum(param.enum);
                    }
                    if (param.default !== undefined) {
                        zodType = zodType.default(param.default);
                    }
                    if (!param.required) {
                        zodType = zodType.optional();
                    }
                    schemaFields[param.name] = zodType;
                }
            }
            const schema = zod_1.z.object(schemaFields);
            const tool = new tools_1.DynamicStructuredTool({
                name: funcConfig.name,
                description: funcConfig.description,
                schema: schema,
                func: (input) => __awaiter(this, void 0, void 0, function* () {
                    throw new Error(`Функция ${funcConfig.name} должна вызываться через executeFunction с контекстом`);
                })
            });
            this.functionTools.set(funcConfig.name, tool);
        }
    }
}
exports.default = ToolsManager;
