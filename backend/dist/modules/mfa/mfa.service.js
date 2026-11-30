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
var MfaService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MfaService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const speakeasy = require("speakeasy");
const qrcode_1 = require("qrcode");
const crypto = require("crypto");
let MfaService = MfaService_1 = class MfaService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(MfaService_1.name);
    }
    async setupTotp(userId, userEmail) {
        try {
            const secret = speakeasy.generateSecret({
                name: `Coffee ERP (${userEmail})`,
                issuer: 'Coffee ERP',
                length: 32,
            });
            let qrCodeDataUrl = '';
            if (secret.otpauth_url) {
                qrCodeDataUrl = await qrcode_1.default.toDataURL(secret.otpauth_url);
            }
            const backupCodes = this.generateBackupCodes(10);
            await this.prisma.user.update({
                where: { id: userId },
                data: {
                    mfaPendingSecret: secret.base32,
                    mfaPendingBackupCodes: backupCodes,
                },
            });
            this.logger.log(`TOTP setup initiated for user ${userId}`);
            return {
                secret: secret.base32,
                qrCode: qrCodeDataUrl,
                backupCodes,
            };
        }
        catch (error) {
            this.logger.error('Error setting up TOTP:', error);
            throw error;
        }
    }
    async verifyAndEnableTotp(userId, token) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { mfaPendingSecret: true, mfaPendingBackupCodes: true },
            });
            if (!user?.mfaPendingSecret) {
                throw new common_1.BadRequestException('No pending TOTP setup found');
            }
            const isValid = speakeasy.totp.verify({
                secret: user.mfaPendingSecret,
                encoding: 'base32',
                token,
                window: 2,
            });
            if (!isValid) {
                throw new common_1.BadRequestException('Invalid or expired TOTP token');
            }
            await this.prisma.user.update({
                where: { id: userId },
                data: {
                    mfaTotpSecret: user.mfaPendingSecret,
                    mfaTotpEnabled: true,
                    mfaBackupCodes: user.mfaPendingBackupCodes || [],
                    mfaPendingSecret: null,
                    mfaPendingBackupCodes: [],
                },
            });
            this.logger.log(`TOTP enabled for user ${userId}`);
            return {
                success: true,
                message: 'TOTP MFA enabled successfully',
            };
        }
        catch (error) {
            this.logger.error('Error verifying TOTP:', error);
            throw error;
        }
    }
    async verifyTotpToken(userId, token) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { mfaTotpSecret: true, mfaTotpEnabled: true },
            });
            if (!user?.mfaTotpEnabled || !user.mfaTotpSecret) {
                return false;
            }
            return speakeasy.totp.verify({
                secret: user.mfaTotpSecret,
                encoding: 'base32',
                token,
                window: 2,
            });
        }
        catch (error) {
            this.logger.error('Error verifying TOTP token:', error);
            return false;
        }
    }
    async generateSmsOtp(userId, phoneNumber) {
        try {
            const otp = crypto.randomInt(100000, 999999).toString();
            const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
            await this.prisma.user.update({
                where: { id: userId },
                data: {
                    mfaSmsOtp: otp,
                    mfaSmsOtpExpiresAt: expiresAt,
                    mfaSmsOtpAttempts: 0,
                },
            });
            this.logger.log(`SMS OTP generated for user ${userId}: ${otp}`);
            return otp;
        }
        catch (error) {
            this.logger.error('Error generating SMS OTP:', error);
            throw error;
        }
    }
    async verifySmsOtp(userId, otp) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    mfaSmsOtp: true,
                    mfaSmsOtpExpiresAt: true,
                    mfaSmsOtpAttempts: true,
                },
            });
            if (!user?.mfaSmsOtp) {
                throw new common_1.BadRequestException('No SMS OTP pending');
            }
            if (new Date() > (user.mfaSmsOtpExpiresAt || new Date())) {
                await this.prisma.user.update({
                    where: { id: userId },
                    data: {
                        mfaSmsOtp: null,
                        mfaSmsOtpExpiresAt: null,
                        mfaSmsOtpAttempts: 0,
                    },
                });
                throw new common_1.BadRequestException('SMS OTP expired');
            }
            if (user.mfaSmsOtpAttempts >= 3) {
                throw new common_1.BadRequestException('Too many failed attempts. Request a new OTP.');
            }
            if (user.mfaSmsOtp !== otp) {
                await this.prisma.user.update({
                    where: { id: userId },
                    data: {
                        mfaSmsOtpAttempts: user.mfaSmsOtpAttempts + 1,
                    },
                });
                throw new common_1.BadRequestException('Invalid SMS OTP');
            }
            await this.prisma.user.update({
                where: { id: userId },
                data: {
                    mfaSmsOtp: null,
                    mfaSmsOtpExpiresAt: null,
                    mfaSmsOtpAttempts: 0,
                },
            });
            this.logger.log(`SMS OTP verified for user ${userId}`);
            return {
                success: true,
                message: 'SMS OTP verified successfully',
            };
        }
        catch (error) {
            this.logger.error('Error verifying SMS OTP:', error);
            throw error;
        }
    }
    async generateEmailOtp(userId, email) {
        try {
            const otp = crypto.randomInt(100000, 999999).toString();
            const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
            await this.prisma.user.update({
                where: { id: userId },
                data: {
                    mfaEmailOtp: otp,
                    mfaEmailOtpExpiresAt: expiresAt,
                    mfaEmailOtpAttempts: 0,
                },
            });
            this.logger.log(`Email OTP generated for user ${userId}: ${otp}`);
            return otp;
        }
        catch (error) {
            this.logger.error('Error generating Email OTP:', error);
            throw error;
        }
    }
    async verifyEmailOtp(userId, otp) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    mfaEmailOtp: true,
                    mfaEmailOtpExpiresAt: true,
                    mfaEmailOtpAttempts: true,
                },
            });
            if (!user?.mfaEmailOtp) {
                throw new common_1.BadRequestException('No Email OTP pending');
            }
            if (new Date() > (user.mfaEmailOtpExpiresAt || new Date())) {
                await this.prisma.user.update({
                    where: { id: userId },
                    data: {
                        mfaEmailOtp: null,
                        mfaEmailOtpExpiresAt: null,
                        mfaEmailOtpAttempts: 0,
                    },
                });
                throw new common_1.BadRequestException('Email OTP expired');
            }
            if (user.mfaEmailOtpAttempts >= 3) {
                throw new common_1.BadRequestException('Too many failed attempts. Request a new OTP.');
            }
            if (user.mfaEmailOtp !== otp) {
                await this.prisma.user.update({
                    where: { id: userId },
                    data: {
                        mfaEmailOtpAttempts: user.mfaEmailOtpAttempts + 1,
                    },
                });
                throw new common_1.BadRequestException('Invalid Email OTP');
            }
            await this.prisma.user.update({
                where: { id: userId },
                data: {
                    mfaEmailOtp: null,
                    mfaEmailOtpExpiresAt: null,
                    mfaEmailOtpAttempts: 0,
                },
            });
            this.logger.log(`Email OTP verified for user ${userId}`);
            return {
                success: true,
                message: 'Email OTP verified successfully',
            };
        }
        catch (error) {
            this.logger.error('Error verifying Email OTP:', error);
            throw error;
        }
    }
    async useBackupCode(userId, backupCode) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { mfaBackupCodes: true },
            });
            if (!user?.mfaBackupCodes) {
                throw new common_1.BadRequestException('No backup codes available');
            }
            const codes = user.mfaBackupCodes;
            const codeIndex = codes.indexOf(backupCode);
            if (codeIndex === -1) {
                throw new common_1.BadRequestException('Invalid backup code');
            }
            codes.splice(codeIndex, 1);
            await this.prisma.user.update({
                where: { id: userId },
                data: { mfaBackupCodes: codes },
            });
            this.logger.log(`Backup code used for user ${userId}, ${codes.length} remaining`);
            return {
                success: true,
                message: `Backup code used successfully. ${codes.length} codes remaining.`,
            };
        }
        catch (error) {
            this.logger.error('Error using backup code:', error);
            throw error;
        }
    }
    async getMfaStatus(userId) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    mfaTotpEnabled: true,
                    mfaBackupCodes: true,
                },
            });
            return {
                totpEnabled: user?.mfaTotpEnabled || false,
                backupCodesCount: user?.mfaBackupCodes?.length || 0,
                totpConfigured: user?.mfaTotpEnabled || false,
            };
        }
        catch (error) {
            this.logger.error('Error getting MFA status:', error);
            throw error;
        }
    }
    async disableMfa(userId, password) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { passwordHash: true },
            });
            await this.prisma.user.update({
                where: { id: userId },
                data: {
                    mfaTotpEnabled: false,
                    mfaTotpSecret: null,
                    mfaSmsOtp: null,
                    mfaEmailOtp: null,
                    mfaBackupCodes: [],
                },
            });
            this.logger.log(`MFA disabled for user ${userId}`);
            return {
                success: true,
                message: 'MFA disabled successfully',
            };
        }
        catch (error) {
            this.logger.error('Error disabling MFA:', error);
            throw error;
        }
    }
    async regenerateBackupCodes(userId) {
        try {
            const newCodes = this.generateBackupCodes(10);
            await this.prisma.user.update({
                where: { id: userId },
                data: { mfaBackupCodes: newCodes },
            });
            this.logger.log(`Backup codes regenerated for user ${userId}`);
            return newCodes;
        }
        catch (error) {
            this.logger.error('Error regenerating backup codes:', error);
            throw error;
        }
    }
    generateBackupCodes(count) {
        const codes = [];
        for (let i = 0; i < count; i++) {
            const code = crypto.randomBytes(4).toString('hex').toUpperCase();
            codes.push(`${code.slice(0, 4)}-${code.slice(4, 8)}`);
        }
        return codes;
    }
    async shouldRequireMfa(userRole) {
        const rolesRequiringMfa = [
            'GENERAL_MANAGER',
            'OPERATIONS_MANAGER',
            'ACCOUNTANT',
        ];
        return rolesRequiringMfa.includes(userRole);
    }
    async hasMfaChallenge(userId) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { mfaTotpEnabled: true },
            });
            return user?.mfaTotpEnabled || false;
        }
        catch (error) {
            this.logger.error('Error checking MFA challenge:', error);
            return false;
        }
    }
};
exports.MfaService = MfaService;
exports.MfaService = MfaService = MfaService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MfaService);
//# sourceMappingURL=mfa.service.js.map