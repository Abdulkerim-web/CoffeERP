"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GrindingModule = void 0;
const common_1 = require("@nestjs/common");
const grinding_controller_1 = require("./grinding.controller");
const grinding_service_1 = require("./grinding.service");
const prisma_module_1 = require("../../prisma/prisma.module");
let GrindingModule = class GrindingModule {
};
exports.GrindingModule = GrindingModule;
exports.GrindingModule = GrindingModule = __decorate([
    (0, common_1.Module)({
        imports: [prisma_module_1.PrismaModule],
        controllers: [grinding_controller_1.GrindingController],
        providers: [grinding_service_1.GrindingService],
        exports: [grinding_service_1.GrindingService],
    })
], GrindingModule);
//# sourceMappingURL=grinding.module.js.map