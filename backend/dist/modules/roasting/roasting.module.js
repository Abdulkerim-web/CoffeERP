"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RoastingModule = void 0;
const common_1 = require("@nestjs/common");
const roasting_controller_1 = require("./roasting.controller");
const roasting_service_1 = require("./roasting.service");
let RoastingModule = class RoastingModule {
};
exports.RoastingModule = RoastingModule;
exports.RoastingModule = RoastingModule = __decorate([
    (0, common_1.Module)({ controllers: [roasting_controller_1.RoastingController], providers: [roasting_service_1.RoastingService] })
], RoastingModule);
//# sourceMappingURL=roasting.module.js.map