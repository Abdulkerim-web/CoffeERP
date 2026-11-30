"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BlockCustomerGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
const skip_customer_block_decorator_1 = require("../decorators/skip-customer-block.decorator");
let BlockCustomerGuard = class BlockCustomerGuard {
    constructor(reflector, jwtService, configService) {
        this.reflector = reflector;
        this.jwtService = jwtService;
        this.configService = configService;
    }
    async canActivate(context) {
        const skip = this.reflector.getAllAndOverride(skip_customer_block_decorator_1.SKIP_CUSTOMER_BLOCK_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (skip) {
            return true;
        }
        const request = context.switchToHttp().getRequest();
        let role = request.user?.role;
        if (!role) {
            const authHeader = request.headers?.authorization;
            if (authHeader && authHeader.startsWith('Bearer ') && this.jwtService) {
                const token = authHeader.slice(7).trim();
                if (token) {
                    try {
                        const secret = this.configService?.get('JWT_SECRET');
                        const payload = await this.jwtService.verifyAsync(token, secret ? { secret } : undefined);
                        role = payload?.role;
                    }
                    catch {
                        return true;
                    }
                }
            }
        }
        if (role === 'CUSTOMER') {
            throw new common_1.ForbiddenException('Portal accounts cannot access internal ERP endpoints.');
        }
        return true;
    }
};
exports.BlockCustomerGuard = BlockCustomerGuard;
exports.BlockCustomerGuard = BlockCustomerGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [core_1.Reflector,
        jwt_1.JwtService,
        config_1.ConfigService])
], BlockCustomerGuard);
//# sourceMappingURL=block-customer.guard.js.map