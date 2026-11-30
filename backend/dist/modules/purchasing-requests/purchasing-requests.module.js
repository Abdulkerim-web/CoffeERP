"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PurchasingRequestsModule = void 0;
const common_1 = require("@nestjs/common");
const purchasing_requests_controller_1 = require("./purchasing-requests.controller");
const purchasing_requests_service_1 = require("./purchasing-requests.service");
const prisma_module_1 = require("../../prisma/prisma.module");
const notifications_module_1 = require("../notifications/notifications.module");
let PurchasingRequestsModule = class PurchasingRequestsModule {
};
exports.PurchasingRequestsModule = PurchasingRequestsModule;
exports.PurchasingRequestsModule = PurchasingRequestsModule = __decorate([
    (0, common_1.Module)({
        imports: [prisma_module_1.PrismaModule, notifications_module_1.NotificationsModule],
        controllers: [purchasing_requests_controller_1.PurchasingRequestsController],
        providers: [purchasing_requests_service_1.PurchasingRequestsService],
        exports: [purchasing_requests_service_1.PurchasingRequestsService],
    })
], PurchasingRequestsModule);
//# sourceMappingURL=purchasing-requests.module.js.map