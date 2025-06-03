import {createLogger} from "@/modules/logger/composables/loggerHelpers";

export function LogMethod(target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;
    const logger = createLogger(target.constructor.name);

    descriptor.value = async function (...args: any[]) {
        const endTimer = logger.time(`${propertyName}`);

        try {
            logger.debug(`Starting method`, {
                method: propertyName,
                args: args.length
            });

            const result = await method.apply(this, args);

            logger.debug(`Method completed successfully`, {
                method: propertyName
            });

            return result;
        } catch (error) {
            logger.error(`Method failed`, {
                method: propertyName
            }, error as Error);
            throw error;
        } finally {
            endTimer();
        }
    };
}