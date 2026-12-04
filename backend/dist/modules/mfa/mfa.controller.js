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
exports.MfaController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const throttler_1 = require("@nestjs/throttler");
const mfa_service_1 = require("./mfa.service");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
let MfaController = class MfaController {
    constructor(mfaService) {
        this.mfaService = mfaService;
    }
    async setupTotp(user) {
        const setup = await this.mfaService.setupTotp(user.id, user.email);
        return {
            success: true,
            data: {
                secret: setup.secret,
                qrCode: setup.qrCode,
                backupCodes: setup.backupCodes,
            },
            message: 'TOTP setup initiated. Scan QR code with authenticator app.',
        };
    }
    async verifyTotp(user, token) {
        const result = await this.mfaService.verifyAndEnableTotp(user.id, token);
        return {
            success: result.success,
            data: null,
            message: result.message,
        };
    }
    async verifyTotpLogin(user, token) {
        const isValid = await this.mfaService.verifyTotpToken(user.id, token);
        if (!isValid) {
            return {
                success: false,
                data: null,
                message: 'Invalid or expired TOTP token',
            };
        }
        return {
            success: true,
            data: null,
            message: 'TOTP verified successfully',
        };
    }
    async generateSmsOtp(user, phoneNumber) {
        await this.mfaService.generateSmsOtp(user.id, phoneNumber);
        return {
            success: true,
            data: null,
            message: 'SMS OTP sent to your phone',
        };
    }
    async verifySmsOtp(user, otp) {
        const result = await this.mfaService.verifySmsOtp(user.id, otp);
        return {
            success: result.success,
            data: null,
            message: result.message,
        };
    }
    async generateEmailOtp(user) {
        await this.mfaService.generateEmailOtp(user.id, user.email);
        return {
            success: true,
            data: null,
            message: 'Email OTP sent to your email address',
        };
    }
    async verifyEmailOtp(user, otp) {
        const result = await this.mfaService.verifyEmailOtp(user.id, otp);
        return {
            success: result.success,
            data: null,
            message: result.message,
        };
    }
    async useBackupCode(user, code) {
        const result = await this.mfaService.useBackupCode(user.id, code);
        return {
            success: result.success,
            data: null,
            message: result.message,
        };
    }
    async getMfaStatus(user) {
        const status = await this.mfaService.getMfaStatus(user.id);
        return {
            success: true,
            data: status,
            message: 'MFA status retrieved',
        };
    }
    async disableMfa(user, password) {
        const result = await this.mfaService.disableMfa(user.id, password);
        return {
            success: result.success,
            data: null,
            message: result.message,
        };
    }
    async regenerateBackupCodes(user) {
        const codes = await this.mfaService.regenerateBackupCodes(user.id);
        return {
            success: true,
            data: { codes },
            message: 'Backup codes regenerated. Store them safely.',
        };
    }
};
exports.MfaController = MfaController;
__decorate([
    (0, common_1.Post)('/totp/setup'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiOperation)({ summary: 'Setup TOTP MFA' }),
    openapi.ApiResponse({ status: 201, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "setupTotp", null);
__decorate([
    (0, common_1.Post)('/totp/verify'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Verify and enable TOTP' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "verifyTotp", null);
__decorate([
    (0, common_1.Post)('/totp/verify-login'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, throttler_1.ThrottlerGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Verify TOTP during login' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "verifyTotpLogin", null);
__decorate([
    (0, common_1.Post)('/sms/generate'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Generate SMS OTP' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('phoneNumber')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "generateSmsOtp", null);
__decorate([
    (0, common_1.Post)('/sms/verify'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Verify SMS OTP' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('otp')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "verifySmsOtp", null);
__decorate([
    (0, common_1.Post)('/email/generate'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Generate Email OTP' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "generateEmailOtp", null);
__decorate([
    (0, common_1.Post)('/email/verify'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Verify Email OTP' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('otp')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "verifyEmailOtp", null);
__decorate([
    (0, common_1.Post)('/backup-code/use'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Use backup code' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "useBackupCode", null);
__decorate([
    (0, common_1.Get)('/status'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, swagger_1.ApiOperation)({ summary: 'Get MFA status' }),
    openapi.ApiResponse({ status: 200, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "getMfaStatus", null);
__decorate([
    (0, common_1.Post)('/disable'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Disable MFA' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)('password')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "disableMfa", null);
__decorate([
    (0, common_1.Post)('/backup-codes/regenerate'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Regenerate backup codes' }),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MfaController.prototype, "regenerateBackupCodes", null);
exports.MfaController = MfaController = __decorate([
    (0, swagger_1.ApiTags)('MFA'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.Controller)({ path: 'mfa', version: '1' }),
    __metadata("design:paramtypes", [mfa_service_1.MfaService])
], MfaController);
//# sourceMappingURL=mfa.controller.js.map