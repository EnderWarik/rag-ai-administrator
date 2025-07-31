"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DIContainer = void 0;
class DIContainer {
    static register(token, service) {
        this.services.set(token, service);
    }
    static get(token) {
        return this.services.get(token);
    }
}
exports.DIContainer = DIContainer;
DIContainer.services = new Map();
