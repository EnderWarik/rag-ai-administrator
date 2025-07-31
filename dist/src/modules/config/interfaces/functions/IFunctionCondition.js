"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FunctionConditionEnum = void 0;
var FunctionConditionEnum;
(function (FunctionConditionEnum) {
    FunctionConditionEnum[FunctionConditionEnum["keyword"] = 0] = "keyword";
    FunctionConditionEnum[FunctionConditionEnum["intent"] = 1] = "intent";
    FunctionConditionEnum[FunctionConditionEnum["regex"] = 2] = "regex";
    FunctionConditionEnum[FunctionConditionEnum["context"] = 3] = "context";
    FunctionConditionEnum[FunctionConditionEnum["custom"] = 4] = "custom";
})(FunctionConditionEnum || (exports.FunctionConditionEnum = FunctionConditionEnum = {}));
