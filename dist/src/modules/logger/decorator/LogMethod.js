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
exports.LogMethod = LogMethod;
const LoggerFactory_1 = require("../../../modules/logger/LoggerFactory");
function LogMethod(target, propertyName, descriptor) {
    const method = descriptor.value;
    const logger = LoggerFactory_1.LoggerFactory.create(target.constructor.name);
    descriptor.value = function (...args) {
        return __awaiter(this, void 0, void 0, function* () {
            const endTimer = logger.time(`${propertyName}`);
            try {
                logger.debug(`Начало метода ${propertyName}`, {
                    method: propertyName,
                    args: args.length
                });
                const result = yield method.apply(this, args);
                logger.debug(`Метод ${propertyName} выполнился успешно`, {
                    method: propertyName
                });
                return result;
            }
            catch (error) {
                logger.error(`Ошибка метода ${propertyName}`, {
                    name: "decorator error",
                    message: propertyName
                }, error);
                throw error;
            }
            finally {
                endTimer();
            }
        });
    };
}
