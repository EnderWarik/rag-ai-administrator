import {z} from "zod";
import {DynamicStructuredTool} from "@langchain/core/tools";
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {Logger} from "@/modules/logger/Logger";
import {EnhancedState} from "@/modules/lang-graph/GraphController";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";

export default class ToolsManager {
    private logger: Logger
    private config: IAIConfig;

    private functionHandlers: Map<string, Function> = new Map();
    private functionTools: Map<string, DynamicStructuredTool> = new Map();

    // //todo: проверить, чтобы не перекликалось с другими юзерамм
    // private currentContext: EnhancedState;

    constructor(config: IAIConfig) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.config = config;
        this.initializeFunctionTools();
    }

    public async executeFunction(functionName: string, parameters: any, context: EnhancedState): Promise<any> {
        const funcConfig = this.config.functions?.find(f => f.name === functionName);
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
            this.logger.debug(`Выполнение функции ${functionName}`, {parameters});
            const result = await handler(context, parameters);
            this.logger.debug(`Функция ${functionName} выполнена успешно`, {result});
            return result;
        } catch (error) {
            this.logger.error(`Ошибка выполнения функции ${functionName}`, error as Error);
            throw error;
        }
    }

    public registerFunctionHandlers(handlers: Record<string, Function>): void {
        for (const [name, handler] of Object.entries(handlers)) {
            this.registerFunctionHandler(name, handler);
        }
    }

    public registerFunctionHandler(name: string, handler: Function): void {
        this.functionHandlers.set(name, handler);
        this.logger.debug(`Зарегистрирован обработчик функции: ${name}`);
    }

    public getFunctionTools() {
        return Array.from(this.functionTools.values());
    }

    // public setCurrentContext(context: EnhancedState): void {
    //     this.currentContext = context;
    // }

    private initializeFunctionTools(): void {
        if (!this.config.functions) return;

        for (const funcConfig of this.config.functions) {
            if (!funcConfig.enabled) continue;

            const schemaFields: Record<string, any> = {};

            if (funcConfig.parameters && funcConfig.parameters.length > 0){
                for (const param of funcConfig.parameters) {
                    let zodType: any;

                    switch (param.type) {
                        case 'string':
                            zodType = z.string();
                            if (param.format === 'phone') {
                                zodType = zodType.regex(/^\+?[0-9]{10,15}$/);
                            } else if (param.format === 'email') {
                                zodType = zodType.email();
                            }
                            break;
                        case 'number':
                            zodType = z.number();
                            break;
                        case 'boolean':
                            zodType = z.boolean();
                            break;
                        case 'array':
                            zodType = z.array(z.any());
                            break;
                        case 'object':
                            zodType = z.object({});
                            break;
                        default:
                            zodType = z.any();
                    }

                    if (param.description) {
                        zodType = zodType.describe(param.description);
                    }

                    if (param.enum && param.enum.length > 0) {
                        zodType = z.enum(param.enum as [string, ...string[]]);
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


            const schema = z.object(schemaFields);

            const tool = new DynamicStructuredTool({
                name: funcConfig.name,
                description: funcConfig.description,
                schema: schema,
                func: async (input) => {
                    throw new Error(`Функция ${funcConfig.name} должна вызываться через executeFunction с контекстом`);
                }
            });

            this.functionTools.set(funcConfig.name, tool);
        }
    }
}