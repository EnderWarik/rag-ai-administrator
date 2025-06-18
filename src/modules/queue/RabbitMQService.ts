import amqp, {Channel, ChannelModel} from 'amqplib';
import {IRabbitMQConfig} from "@/modules/queue/interfaces/IRabbitMQConfig";
import {LoggerFactory} from "@/modules/logger/LoggerFactory";
import {Logger} from "@/modules/logger/Logger";
import {IMessageQueue} from "@/modules/message/interfaces/IMessageQueue";
import {IMessage} from "@/modules/adapters/interfaces/IMessage";

export class RabbitMQService implements IMessageQueue {
    private connection: ChannelModel | null = null;
    private channel: Channel | null = null;
    private isConnected = false;
    private logger: Logger;

    constructor(private config: IRabbitMQConfig) {
        this.logger = LoggerFactory.create(this.constructor.name);
    }

    async connect(): Promise<void> {
        try {
            this.connection = await amqp.connect(this.config.url);
            this.channel = await this.connection.createChannel();

            await this.setupExchangeAndQueue();
            this.setupConnectionHandlers();

            this.isConnected = true;
            this.logger.info('RabbitMQ connected successfully');
        } catch (error) {
            this.logger.error('Failed to connect to RabbitMQ', error as Error);
            throw error;
        }
    }

    async disconnect(): Promise<void> {
        try {
            if (this.channel) await this.channel.close();
            if (this.connection) await this.connection.close();
            this.isConnected = false;
            this.logger.info('RabbitMQ disconnected');
        } catch (error) {
            this.logger.error('Error disconnecting from RabbitMQ', error as Error);
        }
    }

    async add(message: IMessage | IMessage[]): Promise<void> {
        if (!this.isConnected || !this.channel) {
            throw new Error('RabbitMQ not connected');
        }

        try {
            if (Array.isArray(message)) {
                await this.publishBatchAsSingle(message);
            } else {
                await this.publishSingleMessage(message);
            }
        } catch (error) {
            this.logger.error('Failed to publish message', error as Error);
            throw error;
        }
    }

    // isHealthy(): boolean {
    //     return this.isConnected && this.channel !== null;
    // }
    //
    // async getQueueInfo(queueName: string): Promise<any> {
    //     if (!this.channel) {
    //         throw new Error('Channel not available');
    //     }
    //     return await this.channel.checkQueue(queueName);
    // }

    private async publishSingleMessage(message: IMessage): Promise<void> {
        const routingKey = `message.${message.platform}.${message.type}`;
        const payload = JSON.stringify({
            ...message,
            publishedAt: new Date(),
            messageType: 'single'
        });
        const published = this.channel!.publish(
            this.config.exchange,
            routingKey,
            Buffer.from(payload),
            {
                persistent: true,
                messageId: message.id,
                timestamp: Date.now(),
                headers: {
                    platform: message.platform,
                    messageType: message.type,
                    userId: message.userId,
                    chatId: message.chatId
                }
            }
        );

        if (!published) {
            throw new Error('Failed to publish message to RabbitMQ');
        }

        this.logger.debug(`Published single message ${message.id} (${message.type})`);
    }

    private async publishBatchAsSingle(messages: IMessage[]): Promise<void> {
        if (messages.length === 0) return;

        const combined = messages.map(msg =>
            JSON.stringify({
                ...msg,
                publishedAt: new Date(),
                messageType: 'batch'
            })
        ).join('\n');

        const first = messages[0];
        const routingKey = `message.${first.platform}.batch`;

        const published = this.channel!.publish(
            this.config.exchange,
            routingKey,
            Buffer.from(combined),
            {
                persistent: true,
                messageId: `batch_${Date.now()}`,
                timestamp: Date.now(),
                headers: {
                    platform: first.platform,
                    messageType: 'batch',
                    userId: first.userId,
                    chatId: first.chatId,
                    batchSize: messages.length
                }
            }
        );

        if (!published) {
            throw new Error('Failed to publish batch message to RabbitMQ');
        }

        this.logger.info(`Published combined batch (${messages.length} messages)`);
    }

    private async setupExchangeAndQueue(): Promise<void> {
        const {exchange, queues} = this.config;

        await this.channel!.assertExchange(exchange, 'topic', {durable: true});

        // Dead Letter Queue
        await this.channel!.assertQueue(queues.deadLetter, {durable: true});

        // Single messages queue
        const opts = {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': '',
                'x-dead-letter-routing-key': queues.deadLetter,
                'x-message-ttl': 24 * 60 * 60 * 1000
            }
        };
        await this.channel!.assertQueue(queues.messages, opts);

        // Bind only message.*.* and batch routing to same queue
        await this.channel!.bindQueue(queues.messages, exchange, 'message.*.*');
        await this.channel!.bindQueue(queues.messages, exchange, 'message.*.batch');

        this.logger.info('RabbitMQ queue and exchange configured');
    }

    private setupConnectionHandlers(): void {
        this.connection!.on('error', (error) => {
            this.logger.error('RabbitMQ connection error', error as Error);
            this.isConnected = false;
        });

        this.connection!.on('close', () => {
            this.logger.warn('RabbitMQ connection closed');
            this.isConnected = false;
            this.reconnect();
        });

        this.channel!.on('error', (error) => {
            this.logger.error('RabbitMQ channel error', error as Error);
        });

        this.channel!.on('close', () => {
            this.logger.warn('RabbitMQ channel closed');
        });
    }

    private async reconnect(): Promise<void> {
        let attempts = 0;
        const maxAttempts = this.config.retryAttempts;

        while (attempts < maxAttempts && !this.isConnected) {
            try {
                attempts++;
                this.logger.info(`Reconnecting to RabbitMQ (attempt ${attempts} of ${maxAttempts})`);

                await new Promise(resolve => setTimeout(resolve, this.config.retryDelay));
                await this.connect();

                break;
            } catch (error) {
                this.logger.error(`Reconnection attempt ${attempts} failed`, error as Error);

                if (attempts === maxAttempts) {
                    this.logger.error('Max reconnection attempts reached. Manual intervention required.');
                    process.exit(1);
                }
            }
        }
    }
}