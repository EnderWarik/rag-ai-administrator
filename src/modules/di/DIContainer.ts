export class DIContainer {
    private static services = new Map();

    static register<T>(token: any, service: T) {
        this.services.set(token, service);
    }

    static get<T>(token: any): T {
        return this.services.get(token);
    }
}