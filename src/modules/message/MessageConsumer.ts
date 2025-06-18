// import {Message} from "amqplib";
//
// export class MessageConsumer {
//     constructor(
//         private rabbitMQ: RabbitMQService,
//         private config: IRabbitMQConfig
//     ) {
//     }
//
//     async startConsuming(): Promise<void> {
//         await this.consumeSingleMessages();
//         await this.consumeMessageBatches();
//         console.log('✅ Message consumers started');
//     }
//
//     private async consumeSingleMessages(): Promise<void> {
//         const channel = (this.rabbitMQ as any).channel;
//
//         await channel.consume(
//             this.config.queues.messages,
//             async (msg: Message | null) => {
//                 if (!msg) return;
//
//                 try {
//                     const messageData = JSON.parse(msg.content.toString());
//                     console.log('📥 Processing single message:', messageData.id);
//
//                     // Здесь ваша логика обработки одиночного сообщения
//                     await this.processSingleMessage(messageData);
//
//                     channel.ack(msg);
//                 } catch (error) {
//                     console.error('❌ Error processing single message:', error);
//                     channel.nack(msg, false, false); // отправляем в DLQ
//                 }
//             },
//             {
//                 noAck: false,
//                 prefetch: 10 // обрабатываем по 10 сообщений одновременно
//             }
//         );
//     }
//
//     private async consumeMessageBatches(): Promise<void> {
//         const channel = (this.rabbitMQ as any).channel;
//
//         await channel.consume(
//             this.config.queues.messageBatches,
//             async (msg: Message | null) => {
//                 if (!msg) return;
//
//                 try {
//                     const batchData = JSON.parse(msg.content.toString());
//                     console.log(`📥 Processing message batch: ${batchData.batchId} (${batchData.batchSize} messages)`);
//
//                     // Здесь ваша логика обработки батча сообщений
//                     await this.processMessageBatch(batchData);
//
//                     channel.ack(msg);
//                 } catch (error) {
//                     console.error('❌ Error processing message batch:', error);
//                     channel.nack(msg, false, false); // отправляем в DLQ
//                 }
//             },
//             {
//                 noAck: false,
//                 prefetch: 5 // батчи обрабатываем медленнее
//             }
//         );
//     }
//
//     private async processSingleMessage(message: IMessage): Promise<void> {
//         // Ваша логика обработки одиночного сообщения
//         // Например, отправка в AI сервис, сохранение в БД и т.д.
//         console.log(`Processing message from ${message.userId}: ${message.content}`);
//     }
//
//     private async processMessageBatch(batchData: any): Promise<void> {
//         // Ваша логика обработки батча сообщений
//         // Например, контекстный анализ всех сообщений пользователя
//         console.log(`Processing batch for user ${batchData.userId} with ${batchData.messages.length} messages`);
//
//         for (const message of batchData.messages) {
//             await this.processSingleMessage(message);
//         }
//     }
// }
// Интеграция в основной код:
/*

const messageProcessor = new MessageProcessor(messageQueue);
const telegramHandler = new TelegramMessageHandler(
    PlatformEnum.TELEGRAM,
    config,
    messageProcessor
);

// Запуск consumer'а
const consumer = MessageQueueFactory.createConsumer(messageQueue);
await consumer.startConsuming();

// Graceful shutdown
process.on('SIGTERM', async () => {
    await messageQueue.disconnect();
    process.exit(0);
});
*/