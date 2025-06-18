// import {IInputMessageAdapter} from "@/modules/adapters/interfaces/IInputMessageAdapter";
// import {IMessage} from "@/modules/adapters/interfaces/IMessage";
// import {Logger} from "@/modules/logger/Logger";
// import {traceable} from "langsmith/traceable";
// import * as process from "node:process";
// import {CompiledStateGraph} from "@langchain/langgraph";
// import {UserService} from "@/modules/db/services/user/UserService";
// import {LoggerFactory} from "@/modules/logger/LoggerFactory";
// import {AIMessage, HumanMessage} from "@langchain/core/messages";
// import {RunnableConfig} from "@langchain/core/runnables";
// import {MemoryManager} from "@/modules/memory/MemoryManager";
// import {IAdminService} from "@/modules/adapters/admin/IAdminService";
//
// export default class MessageManager {
//     graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>;
//     private inputAdapters: Map<string, IInputMessageAdapter> = new Map();
//     private logger: Logger;
//     private isShuttingDown = false;
//     private adminService: IAdminService;
//     private userService: UserService
//     private memoryManager: MemoryManager
//
//     constructor(
//         graphPromise: Promise<CompiledStateGraph<any, any, any, any, any, any>>,
//         adminService: IAdminService,
//         userService: UserService,
//         memoryManager: MemoryManager
//     ) {
//         this.logger = LoggerFactory.create(this.constructor.name);
//         this.graphPromise = graphPromise;
//         this.adminService = adminService;
//         this.userService = userService
//         this.memoryManager = memoryManager
//     }
//
//     async _processWithAI(message: IMessage): Promise<string | void> {
//         if (!this.graphPromise) {
//             await this.sendErrorMessage(message, 'AI сервис не инициализирован');
//             return;
//         }
//
//         // if (this.adminService?.isUserWaitingForOperator(message.userId, message.platform)) {
//         //     this.logger.info(`Пользователь ${message.userId} ожидает оператора, AI обработка пропущена`);
//         //     return;
//         // }
//
//         try {
//
//             const dto = this.userService.createUserDtoFromMessage(message)
//             let user = await this.userService.findUser(dto)
//
//             if (!user || !user.telegramTopicId) {
//                 if (!user) {
//                     user = await this.userService.createUser(dto);
//                 }
//                 const topicId = await this.adminService.createUserTopic(user)
//                 user = await this.userService.updateUser(user.id, {
//                     telegramTopicId: topicId,
//                 })
//                 await this.adminService.sendWelcomeMessage(user);
//             }
//
//
//             if (user.isOperatorHandle && user.telegramTopicId) {
//
//                 //todo: выпилить это
//                 await this.memoryManager.saveMessage(
//                     user?.id,
//                     user?.platform,
//                     new HumanMessage(message.content)
//                 );
//                 await this.adminService.sendMessageToTopic(user.telegramTopicId, message.content, "ошибка отправки сообщения клиента при работе оператора")
//                 return;
//             }
//
//             const app = await this.graphPromise;
//             const humanMessage = new HumanMessage({
//                 content: message.content,
//             });
//
//             await this.adminService.logUserMessage(user, message);
//
//             const config: RunnableConfig = {
//                 configurable: {
//                     thread_id: message.userId,
//                 },
//             };
//
//             this.logger.debug("Запуск графа обработки");
//
//             const result = await app.invoke({
//                 currentHumanMessage: humanMessage,
//                 userId: user.id,
//                 platform: message.platform
//             }, config);
//             const responseMessages = result.messages;
//
//
//             if (responseMessages && responseMessages.length > 0) {
//                 const lastMessage = responseMessages[responseMessages.length - 1];
//
//                 if (lastMessage instanceof AIMessage) {
//                     const responseText = lastMessage.content as string;
//
//                     await this.adminService.logAIResponse(user, responseText);
//                     this.logger.debug("Ответ AI с памятью", {
//                         response: responseText,
//                         hasMemoryContext: !!result.memoryContext,
//                         hasSummary: !!result.summary
//                     });
//
//                     await this.sendMessage(message, responseText);
//                     return responseText;
//                 }
//             }
//
//         } catch (error) {
//             this.logger.error("Ошибка при обращении к AI сервису с памятью", error as Error);
//             await this.sendErrorMessage(message, 'Ошибка при обращении к AI сервису');
//         }
//     }
//
//     async startAll(): Promise<void> {
//         await this.adminService.start()
//
//         const startPromises = Array.from(this.inputAdapters.values()).map(adapter =>
//             adapter.start().catch(err =>
//                 this.logger.error(`Ошибка запуска ${adapter.platform}:`, err)
//             )
//         );
//         await Promise.all(startPromises);
//     }
//
//     async stopAll(): Promise<void> {
//         this.isShuttingDown = true;
//
//         const stopPromises = Array.from(this.inputAdapters.values()).map(adapter =>
//             adapter.stop().catch(err =>
//                 this.logger.error(`Ошибка остановки ${adapter.platform}:`, err)
//             )
//         );
//         await Promise.all(stopPromises);
//
//         await this.adminService.stop()
//     }
//
//     //
//     // async switchUserToOperator(userId: string, platform: string): Promise<void> {
//     //     if (this.telegramAdmin) {
//     //         await this.telegramAdmin.switchToOperatorMode(userId, platform);
//     //         this.logger.info(`Пользователь ${userId} (${platform}) переключен в режим оператора`);
//     //     }
//     // }
//     //
//     //
//     // async switchUserToAI(userId: string, platform: string): Promise<void> {
//     //     if (this.telegramAdmin) {
//     //         await this.telegramAdmin.switchToAIMode(userId, platform);
//     //         this.logger.info(`Пользователь ${userId} (${platform}) переключен в AI режим`);
//     //     }
//     // }
//     //
//     // async sendOperatorMessage(userId: string, platform: string, message: string): Promise<void> {
//     //     const adapter = this.inputAdapters.get(platform);
//     //     if (!adapter) {
//     //         this.logger.error(`Адаптер для платформы ${platform} не найден`);
//     //         return;
//     //     }
//     //
//     //     try {
//     //         await adapter.sendMessage(userId, `👨‍💼 Оператор: ${message}`);
//     //
//     //         // Логируем сообщение оператора
//     //         if (this.telegramAdmin) {
//     //             await this.telegramAdmin.logTechnicalInfo(
//     //                 userId,
//     //                 platform,
//     //                 'operator_message',
//     //                 {message: `Оператор отправил: ${message}`}
//     //             );
//     //         }
//     //
//     //         this.logger.info(`Сообщение от оператора отправлено пользователю ${userId} (${platform})`);
//     //     } catch (error) {
//     //         this.logger.error(`Ошибка отправки сообщения оператора пользователю ${userId}:`, error as Error);
//     //
//     //         if (this.telegramAdmin) {
//     //             await this.telegramAdmin.logTechnicalInfo(
//     //                 userId,
//     //                 platform,
//     //                 'error',
//     //                 {error: `Ошибка отправки сообщения оператора: ${error.message}`}
//     //             );
//     //         }
//     //     }
//     // }
//
//     async handleMessage(message: IMessage): Promise<void> {
//         this.logger.debug("Сообщение входящее")
//         if (this.isShuttingDown) return;
//
//         try {
//             this.logger.debug(`Новое сообщение от ${message.userId}`, {
//                 platform: message.platform,
//                 content: message.content,
//                 userId: message.userId
//             });
//
//
//             // if (this.telegramAdmin.isUserWaitingForOperator(message.userId, message.platform)) {
//             //     this.logger.info(`Пользователь ${message.userId} (${message.platform}) ожидает оператора`);
//             //
//             //     // Отправляем уведомление пользователю
//             //     const adapter = this.inputAdapters.get(message.platform);
//             //     if (adapter) {
//             //         await adapter.sendMessage(
//             //             message.userId,
//             //             'Ваше сообщение передано оператору. Пожалуйста, ожидайте ответа.'
//             //         );
//             //     }
//             //     return;
//             // }
//
//
//             const invokeWithTracing = this.createInvokeTracing(message);
//             await invokeWithTracing(message);
//         } catch (error) {
//             this.logger.error("Ошибка обработки сообщения", error as Error);
//
//             await this.sendErrorMessage(message, 'Произошла ошибка при обработке сообщения.');
//         }
//     }
//
//     private createInvokeTracing(message: IMessage) {
//         return traceable(
//             async (message: IMessage) => {
//                 return await this._processWithAI(message);
//             },
//             {
//                 name: "langgraph_invoke",
//                 project_name: process.env.LANGSMITH_PROJECT,
//                 tags: [
//                     "langgraph",
//                     "memory",
//                     message.platform,
//                     `user-${message.userId}`,
//                     message.content.length > 100 ? "long-message" : "short-message",
//                 ],
//                 metadata: {
//                     thread_id: message.userId,
//                     user_id: message.userId,
//                     platform: message.platform,
//                     chat_id: message.chatId,
//                     message_length: message.content.length,
//                     word_count: message.content.split(" ").length,
//                     has_question: message.content.includes("?"),
//                     timeSend: new Date().toISOString(),
//                     service: "langgraph",
//                     version: "1.0.0",
//                 }
//             }
//         );
//     }
//
//     private async sendMessage(originalMessage: IMessage, content: string): Promise<void> {
//         const adapter = this.inputAdapters.get(originalMessage.platform);
//
//         if (!adapter) {
//             this.logger.error(`Не найден адаптер для ${originalMessage.platform}`);
//             return;
//         }
//
//         await adapter.sendMessage(originalMessage.chatId, content);
//     }
//
//     private async sendErrorMessage(originalMessage: IMessage, error: string): Promise<void> {
//         await this.sendMessage(originalMessage, `${error}`);
//     }
// }