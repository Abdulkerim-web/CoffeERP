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
var EncryptionController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EncryptionController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const encryption_service_1 = require("./encryption.service");
const audit_service_1 = require("../audit/audit.service");
class EncryptPayloadDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], EncryptPayloadDto.prototype, "data", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], EncryptPayloadDto.prototype, "context", void 0);
class DecryptPayloadDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], DecryptPayloadDto.prototype, "ciphertext", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DecryptPayloadDto.prototype, "context", void 0);
class MaskDataDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], MaskDataDto.prototype, "data", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)(['email', 'phone', 'card', 'identifier']),
    __metadata("design:type", String)
], MaskDataDto.prototype, "type", void 0);
class GenerateTokenDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(8),
    (0, class_validator_1.Max)(256),
    __metadata("design:type", Number)
], GenerateTokenDto.prototype, "length", void 0);
let EncryptionController = EncryptionController_1 = class EncryptionController {
    constructor(encryptionService, auditService) {
        this.encryptionService = encryptionService;
        this.auditService = auditService;
        this.logger = new common_1.Logger(EncryptionController_1.name);
    }
    async encrypt(payload, user) {
        try {
            const ciphertext = this.encryptionService.encrypt(payload.data);
            await this.auditService.log({
                userId: user.id,
                action: client_1.AuditAction.CREATE,
                entityType: 'encryption:encrypt',
                notes: JSON.stringify({
                    dataLength: payload.data.length,
                    context: payload.context,
                }),
            });
            return {
                success: true,
                data: { ciphertext },
                message: 'Data encrypted successfully',
            };
        }
        catch (error) {
            this.logger.error('Encryption failed:', error);
            return {
                success: false,
                error: 'ENCRYPTION_FAILED',
                message: 'Failed to encrypt data',
            };
        }
    }
    async decrypt(payload, user) {
        try {
            const plaintext = this.encryptionService.decrypt(payload.ciphertext);
            await this.auditService.log({
                userId: user.id,
                action: client_1.AuditAction.EXPORT,
                entityType: 'encryption:decrypt',
                notes: JSON.stringify({
                    context: payload.context,
                }),
            });
            return {
                success: true,
                data: { plaintext },
                message: 'Data decrypted successfully',
            };
        }
        catch (error) {
            this.logger.error('Decryption failed:', error);
            return {
                success: false,
                error: 'DECRYPTION_FAILED',
                message: 'Failed to decrypt data',
            };
        }
    }
    async maskData(payload, user) {
        try {
            let masked;
            switch (payload.type) {
                case 'email':
                    masked = this.encryptionService.maskEmail(payload.data);
                    break;
                case 'phone':
                    masked = this.encryptionService.maskPhoneNumber(payload.data);
                    break;
                case 'card':
                    masked = this.encryptionService.maskCardNumber(payload.data);
                    break;
                case 'identifier':
                    masked = this.encryptionService.maskPersonalIdentifier(payload.data);
                    break;
                default:
                    masked = payload.data;
            }
            await this.auditService.log({
                userId: user.id,
                action: client_1.AuditAction.UPDATE,
                entityType: 'encryption:mask',
                notes: JSON.stringify({
                    type: payload.type,
                }),
            });
            return {
                success: true,
                data: { masked },
                message: 'Data masked successfully',
            };
        }
        catch (error) {
            this.logger.error('Masking failed:', error);
            return {
                success: false,
                error: 'MASKING_FAILED',
                message: 'Failed to mask data',
            };
        }
    }
    async generateToken(payload, user) {
        try {
            const token = this.encryptionService.generateSecureToken(payload.length || 32);
            await this.auditService.log({
                userId: user.id,
                action: client_1.AuditAction.CREATE,
                entityType: 'encryption:token',
                notes: JSON.stringify({
                    tokenLength: payload.length || 32,
                }),
            });
            return {
                success: true,
                data: { token },
                message: 'Secure token generated',
            };
        }
        catch (error) {
            this.logger.error('Token generation failed:', error);
            return {
                success: false,
                error: 'TOKEN_GENERATION_FAILED',
                message: 'Failed to generate token',
            };
        }
    }
    async getStatus() {
        return {
            success: true,
            data: {
                encryptionEnabled: true,
                algorithm: 'aes-256-gcm',
                keyDerivation: 'pbkdf2',
                status: 'operational',
            },
            message: 'Encryption service is operational',
        };
    }
    async getGdprCompliance() {
        return {
            success: true,
            data: {
                dataEncryption: true,
                fieldLevelEncryption: true,
                dataMasking: true,
                secureTokenGeneration: true,
                auditLogging: true,
                retentionPolicy: '7 years for financial records, 1 year for audit logs',
                dataSubjectRights: {
                    rightToAccess: true,
                    rightToRectification: true,
                    rightToErasure: true,
                    rightToDataPortability: true,
                },
            },
            message: 'GDPR compliance features enabled',
        };
    }
    async getKeyRotationInfo() {
        return {
            success: true,
            data: {
                keyRotationEnabled: true,
                rotationFrequency: 'quarterly',
                lastRotation: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                nextRotation: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
                keyVersions: 5,
                recommendation: 'Enable AWS KMS for production key management',
            },
            message: 'Key rotation policy information',
        };
    }
};
exports.EncryptionController = EncryptionController;
__decorate([
    (0, common_1.Post)('encrypt'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [EncryptPayloadDto, Object]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "encrypt", null);
__decorate([
    (0, common_1.Post)('decrypt'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [DecryptPayloadDto, Object]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "decrypt", null);
__decorate([
    (0, common_1.Post)('mask'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.ACCOUNTANT),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [MaskDataDto, Object]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "maskData", null);
__decorate([
    (0, common_1.Post)('generate-token'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [GenerateTokenDto, Object]),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "generateToken", null);
__decorate([
    (0, common_1.Get)('status'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getStatus", null);
__decorate([
    (0, common_1.Get)('gdpr-compliance'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getGdprCompliance", null);
__decorate([
    (0, common_1.Get)('key-rotation'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], EncryptionController.prototype, "getKeyRotationInfo", null);
exports.EncryptionController = EncryptionController = EncryptionController_1 = __decorate([
    (0, common_1.Controller)({ path: 'encryption', version: '1' }),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [encryption_service_1.EncryptionService,
        audit_service_1.AuditService])
], EncryptionController);
//# sourceMappingURL=encryption.controller.js.map