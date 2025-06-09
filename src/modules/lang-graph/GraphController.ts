import {Annotation, CompiledStateGraph, END, START, StateGraph} from "@langchain/langgraph";
import {AIMessage, BaseMessage, SystemMessage} from "@langchain/core/messages";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {BaseChatModel} from "@langchain/core/dist/language_models/chat_models";
import ToolsManager from "@/modules/lang-graph/ToolsManager";
import PromptGenerator from "@/modules/lang-graph/PromptGenerator";
import {MemoryManager} from "@/modules/memory/MemoryManager";
import {IMemoryConfig} from "@/modules/memory/interfaces/IMemoryConfig";

export const EnhancedStateAnnotation = Annotation.Root({
    messages: Annotation<BaseMessage[]>({
        reducer: (x: BaseMessage[], y: BaseMessage[]) => x.concat(y),
        default: () => [],
    }),

    userId: Annotation<string>({
        reducer: (x: string, y: string) => y || x,
    }),

    platform: Annotation<string>({
        reducer: (x: string, y: string) => y || x,
        default: () => "console",
    }),

    summary: Annotation<string | undefined>({
        reducer: (x: string | undefined, y: string | undefined) => y ?? x,
        default: () => undefined,
    }),

    memoryContext: Annotation<string>({
        reducer: (x: string, y: string) => y || x,
        default: () => "",
    }),

    shouldExtractMemories: Annotation<boolean>({
        reducer: (x: boolean, y: boolean) => y,
        default: () => false,
    }),

    shouldSummarize: Annotation<boolean>({
        reducer: (x: boolean, y: boolean) => y,
        default: () => false,
    }),
});

export type EnhancedState = typeof EnhancedStateAnnotation.State;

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
            const tools = this.toolsManager.getFunctionTools();
            // @ts-ignore
            const model = this.aiModel.bindTools(tools);

            // Узел извлечения воспоминаний
            const memoryExtractionNode = async (state: EnhancedState) => {
                try {
                    this.logger.debug("memoryExtractionNode вход", state);

                    if (!state.userId || !this.memoryConfig.longTerm.enabled) {
                        return {shouldExtractMemories: false};
                    }

                    //todo: либо добвыить либо выпилить extractionTrigger
                    //const recentMessages = state.messages.slice(-this.memoryConfig.longTerm.extractionTrigger);
                    //
                    // if (recentMessages.length > 0) {
                    await this.memoryManager.processConversation(
                        state.userId,
                        state.platform,
                        state.messages
                    );
                    // }

                    return {shouldExtractMemories: false};
                } catch (error) {
                    this.logger.error("Ошибка в memoryExtractionNode", error as Error);
                    return {shouldExtractMemories: false};
                }
            };

            // Узел внедрения контекста памяти
            const memoryInjectionNode = async (state: EnhancedState) => {
                try {
                    this.logger.debug("memoryInjectionNode вход", state);
                    const context = await this.memoryManager.getContextForPrompt(
                        state.userId,
                        state.platform
                    );

                    let memoryContext = "";

                    if (context.summary) {
                        memoryContext += `\n# КРАТКАЯ СВОДКА ПРЕДЫДУЩИХ РАЗГОВОРОВ\n${context.summary}\n`;
                    }

                    if (context.relevantMemories.length > 0) {
                        const formattedMemories = await this.memoryManager.formatMemoriesForPrompt(
                            context.relevantMemories
                        );
                        memoryContext += formattedMemories;
                    }

                    this.logger.debug("Контекст памяти подготовлен", {
                        userId: state.userId,
                        hasSummary: !!context.summary,
                        memoriesCount: context.relevantMemories.length,
                        memoryContext
                    });

                    return {memoryContext};
                } catch (error) {
                    this.logger.error("Ошибка в memoryInjectionNode", error as Error);
                    return {memoryContext: ""};
                }
            };

            // Основной узел агента
            const agentNode = async (state: EnhancedState) => {
                try {

                    let messages = [...state.messages];

                    //todo: вынести как вызов промпта
                    const enhancedSystemPrompt = this.baseSystemPrompt;


                    const systemMessages = [new SystemMessage(enhancedSystemPrompt)]
                    if (state.memoryContext) {
                        systemMessages.push(new SystemMessage(state.memoryContext))
                    }

                    // if (messages.length === 0 || !(messages[0] instanceof SystemMessage)) {
                    //     messages.unshift(new SystemMessage(enhancedSystemPrompt));
                    // } else {
                    //     messages[0] = new SystemMessage(enhancedSystemPrompt);
                    // }

                    const response = await model.invoke([...systemMessages, ...messages]);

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

            const toolNode = async (state: EnhancedState) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (!(lastMessage instanceof AIMessage) || !lastMessage.tool_calls?.length) {
                    return {messages: []};
                }

                const tools = this.toolsManager.getFunctionTools();
                const toolMessages = [];

                for (const toolCall of lastMessage.tool_calls) {
                    const tool = tools.find(t => t.name === toolCall.name);
                    if (tool) {

                        //todo: выработать единый формат функций
                        const result = await tool.invoke(toolCall.args);
                        const contentString = typeof result === "string" ? result : JSON.stringify(result);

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

            const summarizationNode = async (state: EnhancedState) => {
                try {
                    if (!this.memoryConfig.summary.enabled) {
                        return {shouldSummarize: false};
                    }

                    await this.memoryManager.processConversation(
                        state.userId,
                        state.platform,
                        state.messages
                    );

                    return {shouldSummarize: false};
                } catch (error) {
                    this.logger.error("Ошибка в summarizationNode", error as Error);
                    return {shouldSummarize: false};
                }
            };

            const shouldContinueAfterAgent = (state: EnhancedState) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (!(lastMessage instanceof AIMessage)) {
                    return END;
                }

                if (lastMessage.tool_calls && lastMessage?.tool_calls?.length > 0) {
                    return AgentNodeEnum.tools;
                }

                if (state.shouldSummarize) {
                    return AgentNodeEnum.summarization;
                }

                return END;
            };

            const workflow = new StateGraph(EnhancedStateAnnotation)
                .addNode(AgentNodeEnum.memoryExtraction, memoryExtractionNode)
                .addNode(AgentNodeEnum.memoryInjection, memoryInjectionNode)
                .addNode(AgentNodeEnum.agent, agentNode)
                .addNode(AgentNodeEnum.tools, toolNode)
                .addNode(AgentNodeEnum.summarization, summarizationNode)

                .addEdge(START, AgentNodeEnum.memoryExtraction)
                .addEdge(AgentNodeEnum.memoryExtraction, AgentNodeEnum.memoryInjection)
                .addEdge(AgentNodeEnum.memoryInjection, AgentNodeEnum.agent)

                .addConditionalEdges(AgentNodeEnum.agent, shouldContinueAfterAgent, {
                    [AgentNodeEnum.tools]: AgentNodeEnum.tools,
                    [AgentNodeEnum.summarization]: AgentNodeEnum.summarization,
                    [END]: END,
                })
                .addConditionalEdges(AgentNodeEnum.tools, () => AgentNodeEnum.agent, {
                    [AgentNodeEnum.agent]: AgentNodeEnum.agent,
                })
                .addConditionalEdges(AgentNodeEnum.summarization, () => END, {
                    [END]: END,
                });

            return workflow.compile();

        } catch (error) {
            this.logger.error("Ошибка при компиляции графа", error as Error);
            throw error;
        }
    }
}