"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentsModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const chapa_controller_1 = require("./chapa.controller");
const chapa_service_1 = require("./chapa.service");
const payments_controller_1 = require("./payments.controller");
const payments_service_1 = require("./payments.service");
const sales_commissions_module_1 = require("../sales-commissions/sales-commissions.module");
const email_module_1 = require("../email/email.module");
let PaymentsModule = class PaymentsModule {
};
exports.PaymentsModule = PaymentsModule;
exports.PaymentsModule = PaymentsModule = __decorate([
    (0, common_1.Module)({
        imports: [config_1.ConfigModule, sales_commissions_module_1.SalesCommissionsModule, email_module_1.EmailModule],
        controllers: [chapa_controller_1.ChapaController, payments_controller_1.PaymentsController],
        providers: [payments_service_1.PaymentsService, chapa_service_1.ChapaService],
        exports: [payments_service_1.PaymentsService, chapa_service_1.ChapaService],
    })
], PaymentsModule);
//# sourceMappingURL=payments.module.js.map