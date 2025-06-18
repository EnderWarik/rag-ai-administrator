import {Channel, ConsumeMessage} from 'amqplib';
import {Logger} from '@/modules/logger/Logger';
import {LoggerFactory} from '@/modules/logger/LoggerFactory';
import {MessageHandler} from "@/modules/message/MessageHandler";
import {IMessage} from "@/modules/message/interfaces/IMessage";

export class RabbitMQConsumer {
    private channel: Channel;
    private messageHandler: MessageHandler;
    private logger: Logger;
    private queueName: string;
    private isConsuming = false;
    private consumerTag: string | null = null;
    private readonly consumerId: string;

    constructor(
        channel: Channel,
        messageHandler: MessageHandler,
        queueName: string,
        consumerId?: string
    ) {
        //todo: вынести все в абстракции
        this.channel = channel;
        this.messageHandler = messageHandler;
        this.queueName = queueName;
        this.logger = LoggerFactory.create(`${this.constructor.name}-${consumerId || 'default'}`);
        this.consumerId = consumerId || `consumer-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    async start(): Promise<void> {
        if (this.isConsuming) {
            this.logger.warn('Consumer уже запущен');
            return;
        }

        try {
            await this.channel.prefetch(1);

            const consumeResult = await this.channel.consume(
                this.queueName,
                this.handleMessage.bind(this),
                {
                    noAck: false,
                    consumerTag: this.consumerId
                }
            );

            this.consumerTag = consumeResult.consumerTag;
            this.isConsuming = true;

            this.logger.info(`Consumer запущен: ${this.consumerId}`);
        } catch (error) {
            this.logger.error('Ошибка запуска consumer', error as Error);
            throw error;
        }
    }

    async stop(): Promise<void> {
        if (!this.isConsuming || !this.consumerTag) {
            this.logger.warn('Consumer не запущен');
            return;
        }

        try {
            await this.channel.cancel(this.consumerTag);
            this.isConsuming = false;
            this.consumerTag = null;
            this.logger.info(`Consumer остановлен: ${this.consumerId}`);
        } catch (error) {
            this.logger.error('Ошибка остановки consumer', error as Error);
            throw error;
        }
    }

    getId(): string {
        return this.consumerId;
    }

    isActive(): boolean {
        return this.isConsuming;
    }

    private async handleMessage(msg: ConsumeMessage | null): Promise<void> {
        if (!msg) {
            this.logger.warn('Получено пустое сообщение');
            return;
        }

        const startTime = Date.now();

        try {
            const content = msg.content.toString();
            const messageType = msg.properties.headers?.messageType;

            this.logger.debug(`Обработка сообщения типа: ${messageType}`, {
                messageId: msg.properties.messageId,
                consumerId: this.consumerId
            });

            if (messageType === 'batch') {
                await this.processBatchMessage(content);
            } else {
                await this.processSingleMessage(content);
            }

            this.channel.ack(msg);

            const processingTime = Date.now() - startTime;
            this.logger.debug(`Сообщение обработано за ${processingTime}ms`, {
                messageId: msg.properties.messageId,
                consumerId: this.consumerId
            });

        } catch (error) {
            this.logger.error('Ошибка обработки сообщения', error as Error, {
                messageId: msg.properties.messageId,
                consumerId: this.consumerId
            });

            // Отклоняем сообщение и отправляем в DLQ
            this.channel.nack(msg, false, false);
        }
    }

    private async processSingleMessage(content: string): Promise<void> {
        try {
            const messageData = JSON.parse(content);
            const message: IMessage = {
                id: messageData.id,
                userId: messageData.userId,
                chatId: messageData.chatId,
                content: messageData.content,
                platform: messageData.platform,
                type: messageData.type,
                timeSend: messageData.timestamp,
                metadata: messageData.metadata
            };

            await this.messageHandler.handleMessage(message);
        } catch (error) {
            this.logger.error('Ошибка обработки одиночного сообщения', error as Error);
            throw error;
        }
    }

    private async processBatchMessage(content: string): Promise<void> {
        try {
            const messages = content.split('\n').map(line => JSON.parse(line));

            for (const messageData of messages) {
                const message: IMessage = {
                    id: messageData.id,
                    userId: messageData.userId,
                    chatId: messageData.chatId,
                    content: messageData.content,
                    platform: messageData.platform,
                    type: messageData.type,
                    timeSend: messageData.timestamp,
                    metadata: messageData.metadata
                };

                await this.messageHandler.handleMessage(message);
            }
        } catch (error) {
            this.logger.error('Ошибка обработки batch сообщений', error as Error);
            throw error;
        }
    }
}