import {ChatOpenAI} from "@langchain/openai";
import {END, MessagesAnnotation, START, StateGraph} from "@langchain/langgraph";
import {AIMessage, BaseMessage, HumanMessage, SystemMessage} from "@langchain/core/messages";
import {RunnableConfig} from "@langchain/core/runnables";
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {AIConfigManager} from "@/modules/config/AIConfigManager";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {ParameterExtractor} from "@/modules/extractor/ParameterExtractor";
import {DynamicStructuredTool} from "@langchain/core/tools";
import {z} from "zod";

export class GraphController {
    private inputAdapters: Map<string, IInputMessageAdapter> = new Map();
    private aiService: IAIService;
    private graphPromise: Promise<any> | null = null;
    private isShuttingDown = false;
    private logger: Logger;
    private userContexts: Map<string, BaseMessage[]> = new Map();

    private functionHandlers: Map<string, Function> = new Map();
    private functionTools: Map<string, DynamicStructuredTool> = new Map();


    private systemPrompt: string;
    private tools: DynamicStructuredTool[] = [];
    private configManager: AIConfigManager;

    private parameterExtractor: ParameterExtractor;

    constructor({aiService, configPath}: { aiService: IAIService; configPath: string }) {
        this.logger = createLogger("GraphController");
        this.configManager = new AIConfigManager(configPath);
        this.parameterExtractor = new ParameterExtractor();
        this.aiService = aiService;
        this.systemPrompt = this.configManager.getConfig().systemPrompt!;
        this.initializeFunctionTools();
        this.graphPromise = this.buildAndCompileGraph();
    }

    registerInputAdapter(adapter: IInputMessageAdapter): void {
        this.inputAdapters.set(adapter.platform, adapter);
        adapter.onMessage(this.handleMessage.bind(this));
    }

    async startAll(): Promise<void> {
        const startPromises = Array.from(this.inputAdapters.values()).map(adapter =>
            adapter.start().catch(err =>
                this.logger.error(`Ошибка запуска ${adapter.platform}:`, err)
            )
        );
        await Promise.all(startPromises);
    }

    async stopAll(): Promise<void> {
        this.isShuttingDown = true;
        const stopPromises = Array.from(this.inputAdapters.values()).map(adapter =>
            adapter.stop().catch(err =>
                this.logger.error(`Ошибка остановки ${adapter.platform}:`, err)
            )
        );
        await Promise.all(stopPromises);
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

    public async executeFunction(functionName: string, parameters: any): Promise<any> {
        const funcConfig = this.configManager.getConfig().functions?.find(f => f.name === functionName);
        if (!funcConfig) {
            throw new Error(`Функция ${functionName} не найдена в конфигурации`);
        }

        const handler = this.functionHandlers.get(funcConfig.name);
        if (!handler) {
            this.logger.warn(`Обработчик для функции ${functionName} не найден`);
            //todo: для чего такой ответ?
            return {
                error: `Функция ${functionName} не реализована`,
                mockResponse: true
            };
        }

        try {
            this.logger.info(`Выполнение функции ${functionName}`, {parameters});
            const result = await handler(parameters);
            this.logger.info(`Функция ${functionName} выполнена успешно`, {result});
            return result;
        } catch (error) {
            this.logger.error(`Ошибка выполнения функции ${functionName}`, error as Error);
            throw error;
        }
    }

    private initializeFunctionTools(): void {
        const config = this.configManager.getConfig();
        if (!config.functions) return;

        for (const funcConfig of config.functions) {
            if (!funcConfig.enabled) continue;

            const schemaFields: Record<string, any> = {};

            for (const param of funcConfig.parameters) {
                let zodType: any;

                switch (param.type) {
                    case 'string':
                        zodType = z.string();
                        //todo: проверить валидацию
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

            const schema = z.object(schemaFields);

            const tool = new DynamicStructuredTool({
                name: funcConfig.name,
                description: funcConfig.description,
                schema: schema,
                func: async (input) => {
                    return await this.executeFunction(funcConfig.name, input);
                }
            });

            this.functionTools.set(funcConfig.name, tool);
        }

    }

    private async buildAndCompileGraph() {
        try {
            const config = this.configManager.getConfig();
            const modelConfig = config.model;

            const apiKey = modelConfig.apiKey || process.env.OPENAI_API_KEY;
            if (!apiKey) {
                throw new Error("API ключ не установлен");
            }

            const tool = new DynamicStructuredTool({
                name: "connectOperator",
                description: "Соединить с живым оператором",
                schema: z.object({
                    reason: z.string().describe("Причина обращения")
                }),
                func: async ({reason}) => {
                    this.logger.info("🔧 Вызвана функция connectOperator", {reason});

                    this.logger.info("📞 Запрос на соединение с оператором", {reason});
                    return `Соединяю вас с оператором. Причина: ${reason}. Ожидаемое время ожидания: 2-3 минуты.`;
                }
            })
            const tools = Array.from(this.functionTools.values());


            //todo: продумать смену openai
            const model = new ChatOpenAI({
                openAIApiKey: apiKey,
                model: modelConfig.name,
                temperature: modelConfig.temperature,
                maxTokens: modelConfig.maxTokens,
                streaming: false,
            }).bindTools([tool]);

            const agentNode = async (state: typeof MessagesAnnotation.State) => {
                try {
                    const messages = [...state.messages];

                    // Добавляем системный промпт если его еще нет
                    if (messages.length === 0 || !(messages[0] instanceof SystemMessage)) {
                        messages.unshift(new SystemMessage(this.systemPrompt));
                    }

                    this.logger.debug("🤖 Отправка сообщений в модель", {
                        messageCount: messages.length,
                        lastMessage: messages[messages.length - 1].content
                    });

                    const response = await model.invoke(messages);
                    return {messages: [response]};
                } catch (error) {
                    this.logger.error("❌ Ошибка в agentNode", error as Error);
                    return {
                        messages: [new AIMessage("Извините, произошла ошибка при обработке запроса.")]
                    };
                }
            };

            // Функция для выполнения инструментов
            const toolNode = async (state: typeof MessagesAnnotation.State) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (!lastMessage.tool_calls || lastMessage.tool_calls.length === 0) {
                    return {messages: []};
                }

                const toolMessages = [];
                for (const toolCall of lastMessage.tool_calls) {
                    const tool = this.tools.find(t => t.name === toolCall.name);
                    if (tool) {
                        this.logger.info(`🛠️ Выполнение инструмента: ${toolCall.name}`, toolCall.args);
                        const result = await tool.invoke(toolCall.args);
                        toolMessages.push({
                            tool_call_id: toolCall.id,
                            content: result,
                            name: toolCall.name,
                            type: "tool" as const
                        });
                    }
                }

                return {messages: toolMessages};
            };

            const shouldContinue = (state: typeof MessagesAnnotation.State) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
                    return "tools";
                }

                return END;
            };

            const workflow = new StateGraph(MessagesAnnotation)
                .addNode("agent", agentNode)
                .addNode("tools", toolNode)
                .addEdge(START, "agent")
                .addConditionalEdges("agent", shouldContinue, {
                    tools: "tools",
                    [END]: END,
                })
                .addEdge("tools", "agent");

            return workflow.compile();

        } catch (error) {
            this.logger.error("Ошибка при компиляции графа", error as Error);
            throw error;
        }
    }

    private async handleMessage(message: IMessage): Promise<void> {
        if (this.isShuttingDown) return;

        try {
            this.logger.info(`📨 Новое сообщение от ${message.userId}`, {
                platform: message.platform,
                content: message.content
            });

            await this.processWithAI(message);
        } catch (error) {
            this.logger.error("❌ Ошибка обработки сообщения", error as Error);
            await this.sendErrorMessage(message, 'Произошла ошибка при обработке сообщения.');
        }
    }

    private async processWithAI(message: IMessage): Promise<void> {
        if (!this.graphPromise) {
            await this.sendErrorMessage(message, 'AI сервис не инициализирован');
            return;
        }

        try {
            const app = await this.graphPromise;

            const contextKey = `${message.platform}:${message.userId}`;
            let messages = this.userContexts.get(contextKey) || [];

            const humanMessage = new HumanMessage({
                content: message.content,
            });
            messages.push(humanMessage);

            // Ограничиваем контекст
            if (messages.length > 10) {
                messages = messages.slice(-10);
            }

            const config: RunnableConfig = {
                configurable: {
                    thread_id: contextKey,
                }
            };

            this.logger.debug("🚀 Запуск графа обработки");
            const result = await app.invoke({messages}, config);

            const responseMessages = result.messages;
            if (responseMessages && responseMessages.length > 0) {
                const lastMessage = responseMessages[responseMessages.length - 1];

                if (lastMessage instanceof AIMessage) {
                    messages.push(lastMessage);
                    this.userContexts.set(contextKey, messages);

                    const responseText = lastMessage.content as string;
                    this.logger.info("🤖 Ответ AI", {response: responseText.substring(0, 100) + '...'});

                    await this.sendMessage(message, responseText);
                }
            }

        } catch (error) {
            this.logger.error("❌ Ошибка при обращении к AI сервису", error as Error);
            await this.sendErrorMessage(message, 'Ошибка при обращении к AI сервису');
        }
    }

    private async sendMessage(originalMessage: IMessage, content: string): Promise<void> {
        const adapter = this.inputAdapters.get(originalMessage.platform);

        if (!adapter) {
            this.logger.error(`❌ Не найден адаптер для ${originalMessage.platform}`);
            return;
        }

        await adapter.sendMessage(originalMessage.chatId, content);
    }

    private async sendErrorMessage(originalMessage: IMessage, error: string): Promise<void> {
        await this.sendMessage(originalMessage, `❌ ${error}`);
    }
}

export type {IMessage, IInputMessageAdapter, IAIService};


