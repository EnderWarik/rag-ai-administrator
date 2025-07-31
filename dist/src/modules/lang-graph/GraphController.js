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
exports.GraphController = exports.EnhancedStateAnnotation = void 0;
const langgraph_1 = require("@langchain/langgraph");
const messages_1 = require("@langchain/core/messages");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
exports.EnhancedStateAnnotation = langgraph_1.Annotation.Root({
    messages: (0, langgraph_1.Annotation)({
        reducer: (x, y) => x.concat(y),
        default: () => [],
    }),
    currentHumanMessage: (0, langgraph_1.Annotation)({
        reducer: (x, y) => y || x,
        default: () => null,
    }),
    userId: (0, langgraph_1.Annotation)({
        reducer: (x, y) => y || x,
    }),
    platform: (0, langgraph_1.Annotation)({
        reducer: (x, y) => y || x,
        default: () => "console",
    }),
    summary: (0, langgraph_1.Annotation)({
        reducer: (x, y) => y !== null && y !== void 0 ? y : x,
        default: () => undefined,
    }),
    memoryContext: (0, langgraph_1.Annotation)({
        reducer: (x, y) => y || x,
        default: () => "",
    }),
    shouldSummarize: (0, langgraph_1.Annotation)({
        reducer: (x, y) => y,
        default: () => false,
    }),
});
var AgentNodeEnum;
(function (AgentNodeEnum) {
    AgentNodeEnum["memoryExtraction"] = "memory_extraction";
    AgentNodeEnum["memoryInjection"] = "memory_injection";
    AgentNodeEnum["agent"] = "agent";
    AgentNodeEnum["tools"] = "tools";
    AgentNodeEnum["summarization"] = "summarization";
})(AgentNodeEnum || (AgentNodeEnum = {}));
class GraphController {
    constructor({ aiModel, toolsManager, promptGenerator, memoryManager, memoryConfig }) {
        this.logger = LoggerFactory_1.LoggerFactory.create(this.constructor.name);
        this.aiModel = aiModel;
        this.baseSystemPrompt = promptGenerator.generateEnhancedSystemPrompt();
        this.toolsManager = toolsManager;
        this.memoryManager = memoryManager;
        this.memoryConfig = memoryConfig;
        this.graphPromise = this.buildAndCompileGraph();
    }
    isToolCall(response) {
        var _a;
        if (response.tool_calls && response.tool_calls.length > 0) {
            return true;
        }
        if ((_a = response.additional_kwargs) === null || _a === void 0 ? void 0 : _a.tool_calls) {
            return true;
        }
        if (response.content && Array.isArray(response.content)) {
            return response.content.some((item) => item.type === 'tool_use' ||
                item.type === 'function_call');
        }
        return false;
    }
    getGraphPromise() {
        return this.graphPromise;
    }
    buildAndCompileGraph() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const tools = this.toolsManager.getFunctionTools();
                // console.log(tools)
                // @ts-ignore
                const model = this.aiModel.bindTools(tools);
                const memoryExtractionNode = (state) => __awaiter(this, void 0, void 0, function* () {
                    try {
                        if (!state.userId || !this.memoryConfig.longTerm.enabled) {
                            return;
                        }
                        if (state.currentHumanMessage) {
                            yield this.memoryManager.saveMessage(state.userId, state.platform, state.currentHumanMessage);
                        }
                    }
                    catch (error) {
                        this.logger.error("Ошибка в memoryExtractionNode", error);
                    }
                });
                const memoryInjectionNode = (state) => __awaiter(this, void 0, void 0, function* () {
                    var _a;
                    try {
                        const context = yield this.memoryManager.getContextForPrompt(state.userId, state.platform);
                        let memoryContext = "";
                        if (context.summary) {
                            memoryContext += `\n# КРАТКАЯ СВОДКА ПРЕДЫДУЩИХ РАЗГОВОРОВ\n${context.summary}\n`;
                        }
                        // if (context.relevantMemories.length > 0) {
                        //     const formattedMemories = await this.memoryManager.formatMemoriesForPrompt(
                        //         context.relevantMemories
                        //     );
                        //     memoryContext += formattedMemories;
                        // }
                        this.logger.debug("Контекст памяти подготовлен", {
                            userId: state.userId,
                            hasSummary: !!context.summary,
                            memoryContext
                        });
                        let allMessages = [];
                        if (context.recentMessages && context.recentMessages.length > 0) {
                            const memoryMessages = context.recentMessages.map(message => {
                                return message.messageType === "ai"
                                    ? new messages_1.AIMessage(message.content)
                                    : new messages_1.HumanMessage(message.content);
                            });
                            allMessages = [...memoryMessages];
                        }
                        this.logger.debug("Полная история сообщений подготовлена", {
                            userId: state.userId,
                            hasSummary: !!context.summary,
                            totalMessages: allMessages.length,
                            memoryMessagesCount: ((_a = context.recentMessages) === null || _a === void 0 ? void 0 : _a.length) || 0
                        });
                        return {
                            memoryContext,
                            summary: context.summary,
                            messages: allMessages
                        };
                    }
                    catch (error) {
                        this.logger.error("Ошибка в memoryInjectionNode", error);
                        return { memoryContext: "" };
                    }
                });
                const agentNode = (state) => __awaiter(this, void 0, void 0, function* () {
                    try {
                        const messages = [...state.messages];
                        //todo: вынести как вызов промпта
                        let enhancedSystemPrompt = this.baseSystemPrompt;
                        if (state.memoryContext) {
                            enhancedSystemPrompt += state.memoryContext;
                        }
                        const systemMessage = new messages_1.SystemMessage(enhancedSystemPrompt);
                        const response = yield model.invoke([systemMessage, ...messages]);
                        const shouldSummarize = this.memoryConfig.summary.enabled &&
                            messages.length >= this.memoryConfig.shortTerm.summaryTrigger;
                        if (response.tool_calls && response.tool_calls.length > 0 && response.content) {
                            this.logger.warn("ИИ попытался вызвать функцию И написать текст одновременно. Очищаем текст.");
                            const cleanResponse = new messages_1.AIMessage({
                                content: "", // Убираем текст
                                tool_calls: response.tool_calls,
                                id: response.id,
                                name: response.name
                            });
                            return {
                                messages: [cleanResponse],
                                shouldSummarize
                            };
                        }
                        if (response.content && !this.isToolCall(response)) {
                            yield this.memoryManager.saveMessage(state.userId, state.platform, new messages_1.AIMessage(response));
                        }
                        return {
                            messages: [response],
                            shouldSummarize
                        };
                    }
                    catch (error) {
                        this.logger.error("Ошибка в agentNode", error);
                        return {
                            messages: [new messages_1.AIMessage("Извините, произошла ошибка при обработке запроса.")],
                            shouldSummarize: false
                        };
                    }
                });
                const toolNode = (state) => __awaiter(this, void 0, void 0, function* () {
                    var _a;
                    const lastMessage = state.messages.at(-1);
                    if (!(lastMessage instanceof messages_1.AIMessage) || !((_a = lastMessage.tool_calls) === null || _a === void 0 ? void 0 : _a.length)) {
                        return { messages: [] };
                    }
                    // this.toolsManager.setCurrentContext(state);
                    // const tools = this.toolsManager.getFunctionTools();
                    const toolMessages = [];
                    for (const toolCall of lastMessage.tool_calls) {
                        try {
                            const result = yield this.toolsManager.executeFunction(toolCall.name, toolCall.args, state);
                            const toolMessage = new messages_1.ToolMessage({
                                tool_call_id: toolCall.id || toolCall.name,
                                content: typeof result === "string" ? result : JSON.stringify(result),
                                name: toolCall.name,
                                status: "success"
                            });
                            yield this.memoryManager.saveMessage(state.userId, state.platform, toolMessage);
                            toolMessages.push(toolMessage);
                        }
                        catch (error) {
                            if (error instanceof Error) {
                                const errorMessage = new messages_1.ToolMessage({
                                    tool_call_id: toolCall.id || toolCall.name,
                                    content: `Ошибка выполнения функции: ${error.message}`,
                                    name: toolCall.name,
                                    status: "error"
                                });
                                toolMessages.push(errorMessage);
                            }
                        }
                    }
                    return { messages: toolMessages };
                });
                const summarizationNode = (state) => __awaiter(this, void 0, void 0, function* () {
                    try {
                        if (!this.memoryConfig.summary.enabled) {
                            return { shouldSummarize: false };
                        }
                        yield this.memoryManager.processConversation(state.userId, state.platform, state.messages);
                        return { shouldSummarize: false };
                    }
                    catch (error) {
                        this.logger.error("Ошибка в summarizationNode", error);
                        return { shouldSummarize: false };
                    }
                });
                const shouldContinueAfterAgent = (state) => {
                    var _a;
                    const lastMessage = state.messages[state.messages.length - 1];
                    if (!(lastMessage instanceof messages_1.AIMessage)) {
                        return langgraph_1.END;
                    }
                    if (lastMessage.tool_calls && ((_a = lastMessage === null || lastMessage === void 0 ? void 0 : lastMessage.tool_calls) === null || _a === void 0 ? void 0 : _a.length) > 0) {
                        return AgentNodeEnum.tools;
                    }
                    if (state.shouldSummarize) {
                        return AgentNodeEnum.summarization;
                    }
                    return langgraph_1.END;
                };
                const workflow = new langgraph_1.StateGraph(exports.EnhancedStateAnnotation)
                    .addNode(AgentNodeEnum.memoryExtraction, memoryExtractionNode)
                    .addNode(AgentNodeEnum.memoryInjection, memoryInjectionNode)
                    .addNode(AgentNodeEnum.agent, agentNode)
                    .addNode(AgentNodeEnum.tools, toolNode)
                    .addNode(AgentNodeEnum.summarization, summarizationNode)
                    .addEdge(langgraph_1.START, AgentNodeEnum.memoryExtraction)
                    .addEdge(AgentNodeEnum.memoryExtraction, AgentNodeEnum.memoryInjection)
                    .addEdge(AgentNodeEnum.memoryInjection, AgentNodeEnum.agent)
                    .addConditionalEdges(AgentNodeEnum.agent, shouldContinueAfterAgent, {
                    [AgentNodeEnum.tools]: AgentNodeEnum.tools,
                    [AgentNodeEnum.summarization]: AgentNodeEnum.summarization,
                    [langgraph_1.END]: langgraph_1.END,
                })
                    .addConditionalEdges(AgentNodeEnum.tools, () => AgentNodeEnum.agent, {
                    [AgentNodeEnum.agent]: AgentNodeEnum.agent,
                })
                    .addConditionalEdges(AgentNodeEnum.summarization, () => langgraph_1.END, {
                    [langgraph_1.END]: langgraph_1.END,
                });
                return workflow.compile();
            }
            catch (error) {
                this.logger.error("Ошибка при компиляции графа", error);
                throw error;
            }
        });
    }
}
exports.GraphController = GraphController;
