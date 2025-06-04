import {ChatOpenAI} from "@langchain/openai";
import {END, MessagesAnnotation, START, StateGraph} from "@langchain/langgraph";
import {AIMessage, BaseMessage, HumanMessage, SystemMessage} from "@langchain/core/messages";
import {RunnableConfig} from "@langchain/core/runnables";
import {IMessageAdapter} from "@/modules/adapters/interfaces/IMessageAdapter";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {AIConfigManager} from "@/modules/config/AIConfigManager";
import {ToolNode} from "@langchain/langgraph/prebuilt";

export class GraphController {

    private adapters: Map<string, IMessageAdapter> = new Map();
    private aiService: IAIService;
    private graphPromise: Promise<any> | null = null;
    private isShuttingDown = false;
    private logger: Logger
    private configManager: AIConfigManager;

    private userContexts: Map<string, BaseMessage[]> = new Map();

    constructor({aiService, configPath}: { aiService: IAIService; configPath: string }) {
        this.logger = createLogger("GraphController");
        this.configManager = new AIConfigManager(configPath);
        this.aiService = aiService;
        this.graphPromise = this.buildAndCompileGraph();
    }

    registerAdapter(adapter: IMessageAdapter): void {
        this.adapters.set(adapter.platform, adapter);
        adapter.onMessage(this.handleMessage.bind(this));
    }

    async startAll(): Promise<void> {
        const startPromises = Array.from(this.adapters.values()).map(adapter =>
            adapter.start().catch(err =>
                this.logger.error(`Ошибка запуска ${adapter.platform}:`, err)
            )
        );
        await Promise.all(startPromises);
    }

    async stopAll(): Promise<void> {
        this.isShuttingDown = true;
        const stopPromises = Array.from(this.adapters.values()).map(adapter =>
            adapter.stop().catch(err =>
                this.logger.error(`Ошибка остановки ${adapter.platform}:`, err)
            )
        );
        await Promise.all(stopPromises);
    }

    private async buildAndCompileGraph() {
        try {
            const config = this.configManager.getConfig();
            const modelConfig = config.model;

            const apiKey = modelConfig.apiKey || process.env.OPENAI_API_KEY;
            if (!apiKey) {
                throw new Error("API ключ не установлен");
            }

            const llm = new ChatOpenAI({
                openAIApiKey: apiKey,
                model: modelConfig.name,
                temperature: modelConfig.temperature,
                maxTokens: modelConfig.maxTokens,
                topP: modelConfig.topP,
                frequencyPenalty: modelConfig.frequencyPenalty,
                presencePenalty: modelConfig.presencePenalty,
                stop: modelConfig.stopSequences,
            });

            const tools = this.configManager.getLangChainTools();

            const agentNode = async (state: typeof MessagesAnnotation.State) => {
                try {
                    const messages = [...state.messages];

                    // Добавляем системный промпт
                    if (config.systemPrompt && messages[0]?.constructor.name !== 'SystemMessage') {
                        const systemPrompt = config.systemPrompt + this.configManager.generateFunctionsPrompt();
                        messages.unshift(new SystemMessage(systemPrompt));
                    }

                    // Получаем последнее сообщение пользователя
                    const lastMessage = messages[messages.length - 1];

                    if (lastMessage instanceof HumanMessage) {
                        const messageContent = lastMessage.content as string;

                        // Автоматически определяем функции для вызова
                        const functionsToCall = await this.configManager.detectFunctionsToCall(
                            messageContent,
                            state.context
                        );

                        if (functionsToCall.length > 0) {
                            this.logger.info("Обнаружены функции для вызова", {
                                functions: functionsToCall.map(f => f.name)
                            });

                            // Привязываем tools к модели для этого вызова
                            const relevantTools = tools.filter(tool =>
                                functionsToCall.some(func => func.name === tool.name)
                            );

                            if (relevantTools.length > 0) {
                                const llmWithTools = llm.bindTools(relevantTools);
                                const response = await llmWithTools.invoke(messages);
                                return {messages: [response]};
                            }
                        }
                    }

                    // Стандартный вызов без функций
                    const response = await llm.invoke(messages);
                    return {messages: [response]};

                } catch (error) {
                    this.logger.error("Ошибка в agentNode", error as Error);
                    return {
                        messages: [new AIMessage("Произошла ошибка при обработке запроса.")]
                    };
                }
            };

            // Создаем ToolNode для выполнения функций
            const toolNode = new ToolNode(tools);

            // Функция для определения следующего шага
            const shouldContinue = (state: typeof MessagesAnnotation.State) => {
                const lastMessage = state.messages[state.messages.length - 1];

                // Проверяем, есть ли tool calls в AIMessage
                if ('tool_calls' in lastMessage &&
                    Array.isArray(lastMessage.tool_calls) &&
                    lastMessage.tool_calls.length > 0) {
                    return "tools";
                }

                // Альтернативный способ проверки для старых версий
                if (lastMessage instanceof AIMessage &&
                    lastMessage.additional_kwargs?.tool_calls) {
                    return "tools";
                }

                return END;
            };

            // Строим граф
            const graph = new StateGraph(MessagesAnnotation)
                .addNode("agent", agentNode)
                .addNode("tools", toolNode)
                .addEdge(START, "agent")
                .addConditionalEdges("agent", shouldContinue, {
                    tools: "tools",
                    [END]: END,
                })
                .addEdge("tools", "agent");

            return graph.compile();

        } catch (error) {
            this.logger.error("Ошибка при компиляции графа", error as Error);
            throw error;
        }
    }

    private async handleMessage(message: IMessage): Promise<void> {
        if (this.isShuttingDown) return;

        try {
            this.logger.debug(`Новое сообщение с ${message.platform} от ${message.userId}: ${message.content}`)

            await this.processWithAI(message);

        } catch (error) {
            this.logger.error(`Ошибка обработки сообщения ${message.platform}: ${message.content}`)
            //todo: настроить ответ при ошибке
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

            //todo: настроить контекст в переменную
            if (messages.length > 10) {
                messages = messages.slice(-10);
            }

            const config: RunnableConfig = {
                configurable: {
                    thread_id: contextKey,
                }
            };

            const result = await app.invoke(
                {messages},
                config
            );

            const responseMessages = result.messages;
            if (responseMessages && responseMessages.length > 0) {
                const lastMessage = responseMessages[responseMessages.length - 1];

                if (lastMessage instanceof AIMessage) {

                    messages.push(lastMessage);
                    this.userContexts.set(contextKey, messages);

                    await this.sendMessage(message, lastMessage.content as string);
                }
            }

        } catch (error) {
            this.logger.error(`Ошибка при обращении к AI сервису`)
            await this.sendErrorMessage(message, 'Ошибка при обращении к AI сервису');
        }
    }

    private async sendMessage(originalMessage: IMessage, content: string): Promise<void> {
        const adapter = this.adapters.get(originalMessage.platform);
        this.logger.debug(`Ответ ${originalMessage.userId}: ${content}`)
        if (!adapter) {
            this.logger.error(`Не найден адаптер для ${originalMessage.platform}`)
            return;
        }

        await adapter.sendMessage(originalMessage.chatId, content);
    }

    //todo: поверить
    private async sendErrorMessage(originalMessage: IMessage, error: string): Promise<void> {
        await this.sendMessage(originalMessage, `${error}`);
    }


}

export type {IMessage, IMessageAdapter, IAIService};