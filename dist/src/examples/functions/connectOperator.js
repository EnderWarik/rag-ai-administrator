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
exports.connectOperator = void 0;
const traceable_1 = require("langsmith/traceable");
const LoggerFactory_1 = require("../../modules/logger/LoggerFactory");
const DomainEvents_1 = require("../../modules/events/DomainEvents");
exports.connectOperator = (0, traceable_1.traceable)((context, params) => __awaiter(void 0, void 0, void 0, function* () {
    //todo: добаввить краткую характиристику диалога при коннекте с оператором
    const appLogger = LoggerFactory_1.LoggerFactory.create("app");
    appLogger.debug("Запрос на соединение с оператором", params);
    try {
        DomainEvents_1.DomainEvents.publish("ConnectOperator", parseFloat(context.userId));
        return {
            success: true,
            message: "Соединяю вас с оператором",
            details: {
                waitTime: "Ожидаемое время ожидания: 2-3 минуты",
                alternativeContact: "Вы также можете позвонить нам по телефону +7 (495) 123-45-67"
            }
        };
    }
    catch (error) {
        appLogger.error("Ошибка соединения с оператором", error);
        return {
            success: false,
            error: "Не удалось связаться с оператором",
            alternativeContact: "Пожалуйста, позвоните нам по телефону +7 (495) 123-45-67"
        };
    }
}));
