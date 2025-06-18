import {RabbitMQLoadBalancer} from "@/modules/queue/RabbitMQLoadBalancer";

export class LoadBalancerController {
    constructor(private loadBalancer: RabbitMQLoadBalancer) {
    }

    async getStatus() {
        return this.loadBalancer.getStatus();
    }

    async getMetrics() {
        return {
            general: this.loadBalancer.getMetrics(),
            consumers: this.loadBalancer.getConsumerMetrics()
        };
    }

    async scaleUp() {
        try {
            await this.loadBalancer.forceScaleUp();
            return {success: true, message: 'Consumer добавлен'};
        } catch (error) {
            return {success: false, message: (error as Error).message};
        }
    }

    async scaleDown() {
        try {
            await this.loadBalancer.forceScaleDown();
            return {success: true, message: 'Consumer удален'};
        } catch (error) {
            return {success: false, message: (error as Error).message};
        }
    }
}