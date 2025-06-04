import { ChatOpenAI } from "@langchain/openai";
import { StateGraph, MessagesAnnotation, START, END } from "@langchain/langgraph";
import { HumanMessage, AIMessage, BaseMessage } from "@langchain/core/messages";
import { RunnableConfig } from "@langchain/core/runnables";
import {IMessageAdapter} from "@/modules/adapters/interfaces/IMessageAdapter";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";


interface ConstructorParams {
    messageService: IMessageAdapter;
    aiService: IAIService;
}

export class GraphController {

    private adapters: Map<string, IMessageAdapter> = new Map();
    private aiService: IAIService;
    private graphPromise: Promise<any> | null = null;
    private isShuttingDown = false;
    private logger: Logger

    private userContexts: Map<string, BaseMessage[]> = new Map();

    constructor({ aiService }: { aiService: IAIService }) {
        this.logger = createLogger("GraphController");

        this.aiService = aiService;
        this.graphPromise = this.buildAndCompileGraph();
    }

    private async buildAndCompileGraph() {
        try {
            //todo: придумать смену модели и ключа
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
                    this.logger.error(`Ошибка в agentNode:`, error);
                    //todo: стилизовать текст и вынести
                    return {
                        messages: [new AIMessage("Извините, у меня произошла техническая ошибка.")]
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
            this.logger.error("Ошибка при компиляции графа:", error);
            throw error;
        }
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
                { messages },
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

export type { IMessage, IMessageAdapter, IAIService, ConstructorParams };