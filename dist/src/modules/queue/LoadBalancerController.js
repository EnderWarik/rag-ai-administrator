"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoadBalancerController = void 0;
class LoadBalancerController {
    constructor(loadBalancer) {
        this.loadBalancer = loadBalancer;
    }
    getStatus() {
        return __awaiter(this, void 0, void 0, function* () {
            return this.loadBalancer.getStatus();
        });
    }
    getMetrics() {
        return __awaiter(this, void 0, void 0, function* () {
            return {
                general: this.loadBalancer.getMetrics(),
                consumers: this.loadBalancer.getConsumerMetrics()
            };
        });
    }
    scaleUp() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.loadBalancer.forceScaleUp();
                return { success: true, message: 'Consumer добавлен' };
            }
            catch (error) {
                return { success: false, message: error.message };
            }
        });
    }
    scaleDown() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.loadBalancer.forceScaleDown();
                return { success: true, message: 'Consumer удален' };
            }
            catch (error) {
                return { success: false, message: error.message };
            }
        });
    }
}
exports.LoadBalancerController = LoadBalancerController;
