import { ChatOpenAI } from "@langchain/openai";
import { StateGraph, MessagesAnnotation, START, END } from "@langchain/langgraph";
import { HumanMessage, AIMessage, BaseMessage } from "@langchain/core/messages";
import { RunnableConfig } from "@langchain/core/runnables";
import {IMessageService} from "@/modules/message/interfaces/IMessageService";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {IMessage} from "@/modules/message/interfaces/IMessage";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";


interface ConstructorParams {
    messageService: IMessageService;
    aiService: IAIService;
}

export class GraphController {
    private messageService: IMessageService;
    private aiService: IAIService;
    private graphPromise: Promise<any> | null = null;
    private isShuttingDown = false;
    private logger: Logger

    constructor({ messageService, aiService }: ConstructorParams) {
        this.messageService = messageService;
        this.aiService = aiService;
        this.logger = createLogger("GraphController");

        this.graphPromise = this.buildAndCompileGraph();

        this.messageService.onMessage(this.handleMessage.bind(this));
    }


    private async buildAndCompileGraph() {
        try {
            const apiKey = process.env.OPENAI_API_KEY;

            if (!apiKey) {
                throw new Error("OPENAI_API_KEY не установлен в переменных окружения");
            }

            const llm = new ChatOpenAI({
                openAIApiKey: apiKey,
                model: "gpt-4o-mini",
                temperature: 0.0,
                streaming: false,
            });

            const agentNode = async (state: typeof MessagesAnnotation.State) => {
                try {
                    const response = await llm.invoke(state.messages);
                    return {
                        messages: [response]
                    };
                } catch (error) {
                    console.error("Ошибка в agentNode:", error);
                    return {
                        messages: [new AIMessage("Извините, произошла ошибка при обработке запроса.")]
                    };
                }
            };

            const graph = new StateGraph(MessagesAnnotation)
                .addNode("agent", agentNode)
                .addEdge(START, "agent")
                .addEdge("agent", END);

            const app = graph.compile();

            return app;

        } catch (error) {
            console.error("❌ Ошибка при компиляции графа:", error);
            throw error;
        }
    }

    private async handleMessage(msg: IMessage): Promise<void> {
        if (this.isShuttingDown) {
            return;
        }

        try {
            if (msg.content.toLowerCase().trim() === "exit") {
                await this.handleExitCommand(msg.from);
                return;
            }

            await this.handleOpenAIMessage(msg);

        } catch (error) {
            console.error("Ошибка при обработке сообщения:", error);
            await this.sendErrorMessage(msg.from, "Произошла внутренняя ошибка при обработке сообщения.");
        }
    }

    private async handleExitCommand(from: string): Promise<void> {
        console.log("🔄 Получена команда exit. Завершаю работу...");
        this.isShuttingDown = true;

        try {
            await this.messageService.sendText(from, "До свидания! 👋");
            // Даем время на отправку сообщения
            setTimeout(() => {
                process.exit(0);
            }, 1000);
        } catch (error) {
            console.error("Ошибка при отправке прощального сообщения:", error);
            process.exit(1);
        }
    }

    private async handleOpenAIMessage(msg: IMessage): Promise<void> {
        if (!this.graphPromise) {
            await this.sendErrorMessage(msg.from, "Граф не инициализирован");
            return;
        }

        try {
            const app = await this.graphPromise;

            const humanMessage = new HumanMessage({
                content: msg.content,
            });

            const config: RunnableConfig = {
                configurable: {
                    thread_id: `user_${msg.from}`,
                }
            };

            const result = await app.invoke(
                { messages: [humanMessage] },
                config
            );

            const messages = result.messages;
            if (messages && messages.length > 0) {
                const lastMessage = messages[messages.length - 1];

                if (lastMessage instanceof AIMessage) {
                    await this.messageService.sendText(msg.from, lastMessage.content as string);
                } else {
                    await this.sendErrorMessage(msg.from, "Получен неожиданный тип ответа от AI");
                }
            } else {
                await this.sendErrorMessage(msg.from, "AI не вернул ответ");
            }

        } catch (error) {
            console.error("Ошибка при запуске графа:", error);
            await this.sendErrorMessage(msg.from, "Ошибка при обращении к AI сервису");
        }
    }

    private async sendErrorMessage(to: string, message: string): Promise<void> {
        try {
            await this.messageService.sendText(to, `❌ ${message}`);
        } catch (error) {
            console.error("Не удалось отправить сообщение об ошибке:", error);
        }
    }
}

export type { IMessage, IMessageService, IAIService, ConstructorParams };