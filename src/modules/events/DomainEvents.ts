import {IMessage} from "@/modules/adapters/interfaces/IMessage";

type EventHandler<T> = (payload: T) => void;

interface EventMap {
    QRCodeGenerated: string;
    IncomingMessage: IMessage;
    Shutdown: void;
    OperatorReply: {
        telegramChatId: number,
        text: string | undefined
    }
    ConnectOperator: number
}

export class DomainEvents {
    private static handlers: {
        [K in keyof EventMap]?: EventHandler<EventMap[K]>[];
    } = {};

    static subscribe<K extends keyof EventMap>(
        type: K,
        handler: EventHandler<EventMap[K]>
    ) {
        if (!this.handlers[type]) this.handlers[type] = [];
        this.handlers[type]!.push(handler);
    }

    static publish<K extends keyof EventMap>(
        type: K,
        payload: EventMap[K]
    ) {
        (this.handlers[type] || []).forEach(fn => fn(payload));
    }
}