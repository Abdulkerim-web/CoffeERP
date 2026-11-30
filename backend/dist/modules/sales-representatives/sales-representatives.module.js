"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SalesRepresentativesModule = void 0;
const common_1 = require("@nestjs/common");
const sales_representatives_controller_1 = require("./sales-representatives.controller");
const sales_representatives_service_1 = require("./sales-representatives.service");
let SalesRepresentativesModule = class SalesRepresentativesModule {
};
exports.SalesRepresentativesModule = SalesRepresentativesModule;
exports.SalesRepresentativesModule = SalesRepresentativesModule = __decorate([
    (0, common_1.Module)({
        controllers: [sales_representatives_controller_1.SalesRepresentativesController],
        providers: [sales_representatives_service_1.SalesRepresentativesService],
        exports: [sales_representatives_service_1.SalesRepresentativesService],
    })
], SalesRepresentativesModule);
//# sourceMappingURL=sales-representatives.module.js.map