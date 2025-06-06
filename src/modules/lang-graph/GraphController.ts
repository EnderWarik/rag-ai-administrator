import {CompiledStateGraph, END, MessagesAnnotation, START, StateGraph} from "@langchain/langgraph";
import {AIMessage, SystemMessage} from "@langchain/core/messages";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {IAIConfig} from "@/modules/config/interfaces/IAIConfig";
import {BaseChatModel} from "@langchain/core/dist/language_models/chat_models";
import ToolsManager from "@/modules/lang-graph/ToolsManager";
import PromptGenerator from "@/modules/lang-graph/PromptGenerator";


enum AgentNodeEnum {
    agent = "agent",
    tools = "tools"
}

export class GraphController {
    private aiModel: BaseChatModel;
    private graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>;
    private toolsManager: ToolsManager;

    private logger: Logger;
    private baseSystemPrompt: string

    constructor({aiModel, config, toolsManager, promptGenerator}: {
        aiModel: BaseChatModel,
        config: IAIConfig,
        toolsManager: ToolsManager
        promptGenerator: PromptGenerator
    }) {
        this.logger = createLogger("GraphController");
        this.aiModel = aiModel;
        this.baseSystemPrompt = promptGenerator.generateEnhancedSystemPrompt();
        this.logger.debug(this.baseSystemPrompt)

        this.toolsManager = toolsManager;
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

            const agentNode = async (state: typeof MessagesAnnotation.State) => {
                try {
                    const messages = [...state.messages];

                    if (messages.length === 0 || !(messages[0] instanceof SystemMessage)) {
                        messages.unshift(new SystemMessage(this.baseSystemPrompt));
                    }

                    this.logger.debug("Отправка сообщений в модель", {
                        messageCount: messages.length,
                        lastMessage: messages[messages.length - 1].content
                    });

                    const response = await model.invoke(messages);
                    return {messages: [response]};
                } catch (error) {
                    this.logger.error("Ошибка в agentNode", error as Error);
                    return {
                        messages: [new AIMessage("Извините, произошла ошибка при обработке запроса.")]
                    };
                }
            };

            const toolNode = async (state: typeof MessagesAnnotation.State) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (!(lastMessage instanceof AIMessage)) {
                    return {messages: []};
                }

                if (!lastMessage.tool_calls || lastMessage.tool_calls.length === 0) {
                    return {messages: []};
                }

                const tools = this.toolsManager.getFunctionTools()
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

            const shouldContinue = (state: typeof MessagesAnnotation.State) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (!(lastMessage instanceof AIMessage)) {
                    return END;
                }

                if (lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
                    return AgentNodeEnum.tools;
                }

                return END;
            };

            const workflow = new StateGraph(MessagesAnnotation)
                .addNode(AgentNodeEnum.agent, agentNode)
                .addNode(AgentNodeEnum.tools, toolNode)
                .addEdge(START, AgentNodeEnum.agent)
                .addConditionalEdges(AgentNodeEnum.agent, shouldContinue, {
                    [AgentNodeEnum.tools]: AgentNodeEnum.tools,
                    [END]: END,
                })
                .addEdge(AgentNodeEnum.tools, AgentNodeEnum.agent);

            return workflow.compile();

        } catch (error) {
            this.logger.error("Ошибка при компиляции графа", error as Error);
            throw error;
        }
    }

}


