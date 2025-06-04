// import { Telegraf } from 'telegraf';
//
// export class TelegramAdapter implements IMessageAdapter {
//     platform = 'telegram';
//     private bot: Telegraf;
//     private messageHandler?: (message: IUnifiedMessage) => Promise<void>;
//
//     constructor(token: string) {
//         this.bot = new Telegraf(token);
//         this.setupHandlers();
//     }
//
//     private setupHandlers() {
//         this.bot.on('text', async (ctx) => {
//             if (!this.messageHandler) return;
//
//             const unifiedMessage: IUnifiedMessage = {
//                 id: ctx.message.message_id.toString(),
//                 platform: 'telegram',
//                 userId: ctx.from.id.toString(),
//                 chatId: ctx.chat.id.toString(),
//                 content: ctx.message.text,
//                 timestamp: new Date(ctx.message.date * 1000),
//                 metadata: {
//                     userName: ctx.from.username || ctx.from.first_name,
//                     isGroup: ctx.chat.type !== 'private',
//                     replyToMessageId: ctx.message.reply_to_message?.message_id?.toString()
//                 }
//             };
//
//             await this.messageHandler(unifiedMessage);
//         });
//     }
//
//     async start(): Promise<void> {
//         await this.bot.launch();
//         console.log('✅ Telegram bot started');
//     }
//
//     async stop(): Promise<void> {
//         this.bot.stop('SIGINT');
//         console.log('🛑 Telegram bot stopped');
//     }
//
//     async sendMessage(chatId: string, content: string, options?: any): Promise<void> {
//         await this.bot.telegram.sendMessage(chatId, content, options);
//     }
//
//     onMessage(handler: (message: IUnifiedMessage) => Promise<void>): void {
//         this.messageHandler = handler;
//     }
// }
