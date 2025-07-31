"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DomainEvents = void 0;
class DomainEvents {
    static subscribe(type, handler) {
        if (!this.handlers[type])
            this.handlers[type] = [];
        this.handlers[type].push(handler);
    }
    static publish(type, payload) {
        (this.handlers[type] || []).forEach(fn => fn(payload));
    }
}
exports.DomainEvents = DomainEvents;
DomainEvents.handlers = {};
