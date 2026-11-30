"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SalesRepPortalModule = void 0;
const common_1 = require("@nestjs/common");
const sales_rep_portal_controller_1 = require("./sales-rep-portal.controller");
const sales_rep_portal_service_1 = require("./sales-rep-portal.service");
const sales_commissions_module_1 = require("../sales-commissions/sales-commissions.module");
let SalesRepPortalModule = class SalesRepPortalModule {
};
exports.SalesRepPortalModule = SalesRepPortalModule;
exports.SalesRepPortalModule = SalesRepPortalModule = __decorate([
    (0, common_1.Module)({
        imports: [sales_commissions_module_1.SalesCommissionsModule],
        controllers: [sales_rep_portal_controller_1.SalesRepPortalController],
        providers: [sales_rep_portal_service_1.SalesRepPortalService],
    })
], SalesRepPortalModule);
//# sourceMappingURL=sales-rep-portal.module.js.map