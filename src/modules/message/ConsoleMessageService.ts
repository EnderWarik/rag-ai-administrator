import * as readline from "readline";
import {IMessageService} from "@/modules/message/interfaces/IMessageService";
import {IMessage} from "@/modules/message/interfaces/IMessage";

export class ConsoleMessageService implements IMessageService {
    private rl: readline.Interface;
    private handler?: (msg: IMessage) => Promise<void>;

    constructor() {
        this.rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        this.listen();
    }

    private listen() {
        const ask = () => {
            this.rl.question("User> ", (answer) => {
                const msg: IMessage = {
                    from: "console-user",
                    type: "text",
                    content: answer.trim()
                };
                if (this.handler) {
                    this.handler(msg).catch((e) => {
                        console.error("Ошибка в обработчике сообщений:", e);
                    });
                }
                ask();
            });
        };
        ask();
    }

    onMessage(handler: (msg: IMessage) => Promise<void>): void {
        this.handler = handler;
    }

    async sendText(to: string, text: string): Promise<void> {
        console.log(`Bot>${to}> ${text}`);
    }
}