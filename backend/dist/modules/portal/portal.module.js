"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PortalModule = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
const portal_controller_1 = require("./portal.controller");
const portal_service_1 = require("./portal.service");
const portal_admin_controller_1 = require("./portal-admin.controller");
const portal_admin_service_1 = require("./portal-admin.service");
const prisma_module_1 = require("../../prisma/prisma.module");
let PortalModule = class PortalModule {
};
exports.PortalModule = PortalModule;
exports.PortalModule = PortalModule = __decorate([
    (0, common_1.Module)({
        imports: [
            prisma_module_1.PrismaModule,
            jwt_1.JwtModule.registerAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: (config) => ({
                    secret: config.get('JWT_SECRET'),
                    signOptions: { expiresIn: config.get('JWT_EXPIRES_IN', '15m') },
                }),
            }),
        ],
        controllers: [portal_controller_1.PortalController, portal_admin_controller_1.PortalAdminController],
        providers: [portal_service_1.PortalService, portal_admin_service_1.PortalAdminService],
        exports: [portal_service_1.PortalService, portal_admin_service_1.PortalAdminService],
    })
], PortalModule);
//# sourceMappingURL=portal.module.js.map