import {CompiledStateGraph, END, MessagesAnnotation, START, StateGraph} from "@langchain/langgraph";
import {AIMessage, SystemMessage} from "@langchain/core/messages";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {BaseChatModel} from "@langchain/core/dist/language_models/chat_models";
import ToolsManager from "@/modules/lang-graph/ToolsManager";
import PromptGenerator from "@/modules/lang-graph/PromptGenerator";
import {MemoryManager} from "@/modules/memory/MemoryManager";
import {IMemoryConfig} from "@/modules/memory/interfaces/IMemoryConfig";

type BaseState = typeof MessagesAnnotation.State;

interface EnhancedState extends BaseState {
    userId?: string;
    platform?: string;
    summary?: string;
    memoryContext?: string;
    shouldExtractMemories?: boolean;
    shouldSummarize?: boolean;
}

enum AgentNodeEnum {
    memoryExtraction = "memory_extraction",
    memoryInjection = "memory_injection",
    agent = "agent",
    tools = "tools",
    summarization = "summarization"
}

export class GraphController {
    private aiModel: BaseChatModel;
    private graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>;
    private toolsManager: ToolsManager;
    private memoryManager: MemoryManager;
    private memoryConfig: IMemoryConfig;
    private logger: Logger;
    private baseSystemPrompt: string;

    constructor({
                    aiModel,
                    config,
                    toolsManager,
                    promptGenerator,
                    memoryManager,
                    memoryConfig
                }: {
        aiModel: BaseChatModel,
        config: IAIConfig,
        toolsManager: ToolsManager,
        promptGenerator: PromptGenerator,
        memoryManager: MemoryManager,
        memoryConfig: IMemoryConfig
    }) {
        this.logger = createLogger("GraphController");
        this.aiModel = aiModel;
        this.baseSystemPrompt = promptGenerator.generateEnhancedSystemPrompt();
        this.toolsManager = toolsManager;
        this.memoryManager = memoryManager;
        this.memoryConfig = memoryConfig;
        this.graphPromise = this.buildAndCompileGraph();
    }

    getGraphPromise(): Promise<any> {
        return this.graphPromise;
    }

    private async buildAndCompileGraph(): Promise<CompiledStateGraph<any, any, any, any, any, any>> {
        try {
            const tools = this.toolsManager.getFunctionTools()

            // @ts-ignore
            const model = this.aiModel.bindTools(tools);

            // Узел извлечения воспоминаний
            const memoryExtractionNode = async (state: EnhancedState) => {
                try {

                    console.log("input on memoryExtractionNode", state)
                    if (!state.userId || !state.platform || !this.memoryConfig.longTerm.enabled) {
                        return {shouldExtractMemories: false};
                    }

                    // Извлекаем новые сообщения (последние человеческие сообщения)
                    const recentMessages = state.messages.slice(-this.memoryConfig.longTerm.extractionTrigger);

                    if (recentMessages.length > 0) {
                        await this.memoryManager.processConversation(
                            state.userId,
                            state.platform,
                            recentMessages
                        );
                    }

                    return {shouldExtractMemories: false};
                } catch (error) {
                    this.logger.error("Ошибка в memoryExtractionNode", error as Error);
                    return {shouldExtractMemories: false};
                }
            };

            // Узел внедрения контекста памяти
            const memoryInjectionNode = async (state: EnhancedState) => {
                try {
                    if (!state.userId || !state.platform) {
                        return {memoryContext: ""};
                    }

                    const context = await this.memoryManager.getContextForPrompt(
                        state.userId,
                        state.platform
                    );

                    let memoryContext = "";

                    // Добавляем summary если есть
                    if (context.summary) {
                        memoryContext += `\n# КРАТКАЯ СВОДКА ПРЕДЫДУЩИХ РАЗГОВОРОВ\n${context.summary}\n`;
                    }

                    // Добавляем релевантные воспоминания
                    if (context.relevantMemories.length > 0) {
                        const formattedMemories = await this.memoryManager.formatMemoriesForPrompt(
                            context.relevantMemories
                        );
                        memoryContext += formattedMemories;
                    }

                    this.logger.debug("Контекст памяти подготовлен", {
                        userId: state.userId,
                        hasSummary: !!context.summary,
                        memoriesCount: context.relevantMemories.length
                    });

                    return {memoryContext};
                } catch (error) {
                    this.logger.error("Ошибка в memoryInjectionNode", error as Error);
                    return {memoryContext: ""};
                }
            };

            // Основной узел агента с поддержкой памяти
            const agentNode = async (state: EnhancedState) => {
                try {
                    const messages = [...state.messages];

                    // Создаем улучшенный системный промпт с контекстом памяти
                    let enhancedSystemPrompt = this.baseSystemPrompt;

                    if (state.memoryContext) {
                        enhancedSystemPrompt += "\n" + state.memoryContext;
                    }

                    // Добавляем или обновляем системное сообщение
                    if (messages.length === 0 || !(messages[0] instanceof SystemMessage)) {
                        messages.unshift(new SystemMessage(enhancedSystemPrompt));
                    } else {
                        messages[0] = new SystemMessage(enhancedSystemPrompt);
                    }

                    this.logger.debug("Отправка сообщений в модель с контекстом памяти", {
                        messageCount: messages.length,
                        hasMemoryContext: !!state.memoryContext,
                        lastMessage: messages[messages.length - 1].content.toString().substring(0, 100)
                    });

                    const response = await model.invoke(messages);

                    // Определяем, нужна ли суммаризация
                    const shouldSummarize = this.memoryConfig.summary.enabled &&
                        messages.length >= this.memoryConfig.shortTerm.summaryTrigger;

                    return {
                        messages: [response],
                        shouldSummarize
                    };
                } catch (error) {
                    this.logger.error("Ошибка в agentNode", error as Error);
                    return {
                        messages: [new AIMessage("Извините, произошла ошибка при обработке запроса.")],
                        shouldSummarize: false
                    };
                }
            };

            // Узел выполнения инструментов (без изменений)
            const toolNode = async (state: EnhancedState) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (!(lastMessage instanceof AIMessage)) {
                    return {messages: []};
                }

                if (!lastMessage.tool_calls || lastMessage.tool_calls.length === 0) {
                    return {messages: []};
                }

                const tools = this.toolsManager.getFunctionTools();
                const toolMessages = [];

                for (const toolCall of lastMessage.tool_calls) {
                    const tool = tools.find(t => t.name === toolCall.name);
                    if (tool) {
                        this.logger.info(`Выполнение инструмента: ${toolCall.name}`, toolCall.args);
                        const result = await tool.invoke(toolCall.args);

                        //todo: выработать единый формат функций
                        const contentString =
                            typeof result === "string" ? result : JSON.stringify(result);

                        toolMessages.push({
                            tool_call_id: toolCall.id,
                            content: contentString,
                            name: toolCall.name,
                            type: "tool" as const
                        });
                    }
                }

                return {messages: toolMessages};
            };

            // Узел суммаризации
            const summarizationNode = async (state: EnhancedState) => {
                try {
                    if (!state.userId || !state.platform || !this.memoryConfig.summary.enabled) {
                        return {shouldSummarize: false};
                    }

                    // Процессируем разговор и создаем summary
                    await this.memoryManager.processConversation(
                        state.userId,
                        state.platform,
                        state.messages
                    );

                    this.logger.debug("Суммаризация завершена", {userId: state.userId});
                    return {shouldSummarize: false};
                } catch (error) {
                    this.logger.error("Ошибка в summarizationNode", error as Error);
                    return {shouldSummarize: false};
                }
            };

            // Условные переходы
            const shouldContinueAfterAgent = (state: EnhancedState) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (!(lastMessage instanceof AIMessage)) {
                    return END;
                }

                if (lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
                    return AgentNodeEnum.tools;
                }

                // Проверяем, нужна ли суммаризация
                if (state.shouldSummarize) {
                    return AgentNodeEnum.summarization;
                }

                return END;
            };

            const shouldContinueAfterTools = (state: EnhancedState) => {
                return AgentNodeEnum.agent;
            };

            const shouldContinueAfterSummarization = (state: EnhancedState) => {
                return END;
            };

            // Строим граф
            const workflow = new StateGraph({
                ...MessagesAnnotation,
                userId: {
                    value: (x: string | undefined, y: string | undefined) => y ?? x,
                    default: () => undefined
                },
                platform: {
                    value: (x: string | undefined, y: string | undefined) => y ?? x,
                    default: () => undefined
                },
                summary: {
                    value: (x: string | undefined, y: string | undefined) => y ?? x,
                    default: () => undefined
                },
                memoryContext: {
                    value: (x: string | undefined, y: string | undefined) => y ?? x,
                    default: () => ""
                },
                shouldExtractMemories: {
                    value: (x: boolean | undefined, y: boolean | undefined) => y ?? x,
                    default: () => false
                },
                shouldSummarize: {
                    value: (x: boolean | undefined, y: boolean | undefined) => y ?? x,
                    default: () => false
                }
            })
                .addNode(AgentNodeEnum.memoryExtraction, memoryExtractionNode)
                .addNode(AgentNodeEnum.memoryInjection, memoryInjectionNode)
                .addNode(AgentNodeEnum.agent, agentNode)
                .addNode(AgentNodeEnum.tools, toolNode)
                .addNode(AgentNodeEnum.summarization, summarizationNode)

                // Маршрутизация
                .addEdge(START, AgentNodeEnum.memoryExtraction)
                .addEdge(AgentNodeEnum.memoryExtraction, AgentNodeEnum.memoryInjection)
                .addEdge(AgentNodeEnum.memoryInjection, AgentNodeEnum.agent)

                .addConditionalEdges(AgentNodeEnum.agent, shouldContinueAfterAgent, {
                    [AgentNodeEnum.tools]: AgentNodeEnum.tools,
                    [AgentNodeEnum.summarization]: AgentNodeEnum.summarization,
                    [END]: END,
                })
                .addConditionalEdges(AgentNodeEnum.tools, shouldContinueAfterTools, {
                    [AgentNodeEnum.agent]: AgentNodeEnum.agent,
                })
                .addConditionalEdges(AgentNodeEnum.summarization, shouldContinueAfterSummarization, {
                    [END]: END,
                });

            return workflow.compile();

        } catch (error) {
            this.logger.error("Ошибка при компиляции графа с памятью", error as Error);
            throw error;
        }
    }
}