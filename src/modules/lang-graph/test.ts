// GraphController.ts - упрощенная версия
import {ChatOpenAI} from "@langchain/openai";
import {END, MessagesAnnotation, START, StateGraph} from "@langchain/langgraph";
import {AIMessage, BaseMessage, HumanMessage, SystemMessage} from "@langchain/core/messages";
import {RunnableConfig} from "@langchain/core/runnables";
import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
import {IAIService} from "@/modules/ai/interfaces/IAIService";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";
import {createLogger} from "@/modules/logger/composables/loggerHelpers";
import {Logger} from "@/modules/logger/Logger";
import {DynamicStructuredTool} from "@langchain/core/tools";
import {z} from "zod";
import {SYSTEM_PROMPT} from "@/modules/lang-graph/constnants";

export class GraphController {
    private adapters: Map<string, IInputMessageAdapter> = new Map();
    private aiService: IAIService;
    private graphPromise: Promise<any> | null = null;
    private isShuttingDown = false;
    private logger: Logger;
    private userContexts: Map<string, BaseMessage[]> = new Map();
    private systemPrompt: string | undefined;
    private tools: DynamicStructuredTool[] = [];

    constructor({aiService}: { aiService: IAIService }) {
        this.logger = createLogger("GraphController");
        this.aiService = aiService;
        this.initializeSystemPrompt();
        this.initializeTools();
        this.graphPromise = this.buildAndCompileGraph();
    }

    registerAdapter(adapter: IInputMessageAdapter): void {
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

    private initializeSystemPrompt(): void {
        this.systemPrompt = SYSTEM_PROMPT
    }

    private initializeTools(): void {
        this.tools.push(new DynamicStructuredTool({
            name: "getServiceInfo",
            description: "Получить информацию об услуге салона красоты (цена, длительность)",
            schema: z.object({
                serviceName: z.string().describe("Название услуги")
            }),
            func: async ({serviceName}) => {
                this.logger.info("🔧 Вызвана функция getServiceInfo", {serviceName});

                // Здесь будет ваш реальный API вызов
                const services: Record<string, any> = {
                    'шугаринг бикини': {price: 700, duration: 30, description: 'Глубокое бикини'},
                    'шугаринг ног': {price: 705, duration: 31, description: 'Стопы'},
                    'депиляция ног': {price: 1300, duration: 45, description: 'Ноги полностью'},
                    'депиляция голеней': {price: 700, duration: 25, description: 'Только голени'},
                    'депиляция подмышек': {price: 250, duration: 15, description: 'Подмышечные впадины'}
                };

                const key = Object.keys(services).find(k =>
                    serviceName.toLowerCase().includes(k) || k.includes(serviceName.toLowerCase())
                );

                if (key) {
                    const service = services[key];
                    this.logger.info("✅ Услуга найдена", service);
                    return `Услуга: ${service.description}\nЦена: ${service.price} рублей\nДлительность: ${service.duration} минут`;
                }

                this.logger.warn("❌ Услуга не найдена", {serviceName});
                return `Услуга "${serviceName}" не найдена. Доступные услуги: ${Object.keys(services).join(', ')}`;
            }
        }));

        this.tools.push(new DynamicStructuredTool({
            name: "getBranchInfo",
            description: "Получить информацию о филиале салона",
            schema: z.object({
                branchName: z.string().optional().describe("Название филиала")
            }),
            func: async ({branchName}) => {
                this.logger.info("🔧 Вызвана функция getBranchInfo", {branchName});

                const branches: Record<string, any> = {
                    'спортивная': {
                        address: 'ул. Доватора 6/6, корпус 8',
                        metro: 'м. Спортивная',
                        hours: '10:00-22:00',
                        phone: '+7 (495) 123-45-67'
                    },
                    'вднх': {
                        address: 'Звёздный бульвар, д. 10',
                        metro: 'м. ВДНХ',
                        hours: '09:00-21:00',
                        phone: '+7 (495) 234-56-78'
                    }
                };

                if (!branchName) {
                    this.logger.info("📋 Запрошен список всех филиалов");
                    return `Наши филиалы:\n${Object.entries(branches).map(([name, info]) =>
                        `- ${name}: ${info.metro}, ${info.hours}`
                    ).join('\n')}`;
                }

                const key = Object.keys(branches).find(k =>
                    branchName.toLowerCase().includes(k) || k.includes(branchName.toLowerCase())
                );

                if (key) {
                    const branch = branches[key];
                    this.logger.info("✅ Филиал найден", branch);
                    return `Филиал ${key}:\nАдрес: ${branch.address}\nМетро: ${branch.metro}\nВремя работы: ${branch.hours}\nТелефон: ${branch.phone}`;
                }

                this.logger.warn("❌ Филиал не найден", {branchName});
                return `Филиал "${branchName}" не найден`;
            }
        }));

        this.tools.push(new DynamicStructuredTool({
            name: "getCurrentTime",
            description: "Получить текущее время и дату",
            schema: z.object({
                timezone: z.string().default("Europe/Moscow").describe("Часовой пояс")
            }),
            func: async ({timezone}) => {
                this.logger.info("🔧 Вызвана функция getCurrentTime", {timezone});

                const now = new Date();
                const time = now.toLocaleTimeString('ru-RU', {timeZone: timezone});
                const date = now.toLocaleDateString('ru-RU', {
                    timeZone: timezone,
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });

                this.logger.info("✅ Время получено", {time, date});
                return `Текущее время: ${time}\nДата: ${date}`;
            }
        }));

        this.tools.push(new DynamicStructuredTool({
            name: "cancelBooking",
            description: "Отменить запись клиента",
            schema: z.object({
                phone: z.string().describe("Номер телефона клиента"),
                bookingId: z.string().optional().describe("ID записи")
            }),
            func: async ({phone, bookingId}) => {
                this.logger.info("🔧 Вызвана функция cancelBooking", {phone, bookingId});

                // Здесь будет реальный API вызов
                // const result = await api.cancelBooking(phone, bookingId);

                this.logger.info("✅ Запись отменена", {phone});
                return `Запись для номера ${phone} успешно отменена. Если была предоплата, она вернется в течение 3-5 дней.`;
            }
        }));

        this.tools.push(new DynamicStructuredTool({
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
        }));
    }

    private async buildAndCompileGraph() {
        try {
            const apiKey = process.env.OPENAI_API_KEY;
            if (!apiKey) {
                throw new Error("OPENAI_API_KEY не установлен");
            }

            // Создаем модель с привязанными инструментами
            const model = new ChatOpenAI({
                openAIApiKey: apiKey,
                model: "gpt-4o-mini",
                temperature: 0.3,
                streaming: false,
            }).bindTools(this.tools);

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

            // Функция маршрутизации
            const shouldContinue = (state: typeof MessagesAnnotation.State) => {
                const lastMessage = state.messages[state.messages.length - 1];

                if (lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
                    return "tools";
                }

                return END;
            };

            // Создаем граф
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
            this.logger.error("❌ Ошибка при компиляции графа", error as Error);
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
        const adapter = this.adapters.get(originalMessage.platform);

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