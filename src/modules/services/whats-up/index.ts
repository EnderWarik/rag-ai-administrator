// import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
//
// export class WhatsAppAdapter implements IMessageAdapter {
//     platform = 'whatsapp';
//     private sock: any;
//     private messageHandler?: (message: IUnifiedMessage) => Promise<void>;
//
//     async start(): Promise<void> {
//         const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
//
//         this.sock = makeWASocket({
//             auth: state,
//             printQRInTerminal: true
//         });
//
//         this.sock.ev.on('creds.update', saveCreds);
//
//         this.sock.ev.on('messages.upsert', async (m: any) => {
//             if (!this.messageHandler) return;
//
//             const msg = m.messages[0];
//             if (!msg.message || msg.key.fromMe) return;
//
//             const unifiedMessage: IUnifiedMessage = {
//                 id: msg.key.id,
//                 platform: 'whatsapp',
//                 userId: msg.key.remoteJid,
//                 chatId: msg.key.remoteJid,
//                 content: msg.message.conversation || msg.message.extendedTextMessage?.text || '',
//                 timestamp: new Date(msg.messageTimestamp * 1000),
//                 metadata: {
//                     isGroup: msg.key.remoteJid.endsWith('@g.us')
//                 }
//             };
//
//             await this.messageHandler(unifiedMessage);
//         });
//
//         console.log('✅ WhatsApp client started');
//     }
//
//     async stop(): Promise<void> {
//         this.sock.end();
//         console.log('🛑 WhatsApp client stopped');
//     }
//
//     async sendMessage(chatId: string, content: string): Promise<void> {
//         await this.sock.sendMessage(chatId, { text: content });
//     }
//
//     onMessage(handler: (message: IUnifiedMessage) => Promise<void>): void {
//         this.messageHandler = handler;
//     }
// }
