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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../prisma/prisma.service");
const bcrypt = require("bcrypt");
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 30;
let AuthService = class AuthService {
    constructor(prisma, jwtService, config) {
        this.prisma = prisma;
        this.jwtService = jwtService;
        this.config = config;
    }
    async login(dto, ipAddress, userAgent) {
        let user = await this.prisma.user.findUnique({
            where: { email: dto.identifier.toLowerCase() },
            include: { portal_customer: true },
        });
        if (!user) {
            user = await this.prisma.user.findUnique({
                where: { employeeId: dto.identifier.toLowerCase() },
                include: { portal_customer: true },
            });
        }
        if (!user) {
            const regApp = await this.prisma.customerRegistrationApplication.findFirst({
                where: { email: dto.identifier.toLowerCase().trim() },
                orderBy: { submittedAt: 'desc' },
            });
            if (regApp && (await bcrypt.compare(dto.password, regApp.passwordHash))) {
                if (regApp.status === 'PENDING') {
                    throw new common_1.ForbiddenException('Your registration is pending manager approval.');
                }
                if (regApp.status === 'DENIED') {
                    throw new common_1.ForbiddenException('Your registration was not approved. Please contact Flavor Coffee.');
                }
            }
            throw new common_1.UnauthorizedException('Invalid username/email or password.');
        }
        if (user.lockedUntil && user.lockedUntil > new Date()) {
            const minutesLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
            throw new common_1.ForbiddenException(`Account locked. Try again in ${minutesLeft} minutes.`);
        }
        if (user.status !== 'ACTIVE') {
            throw new common_1.ForbiddenException('Account is inactive. Contact administrator.');
        }
        if (user.role === 'CUSTOMER') {
            if (!user.portal_customer || !user.portal_customer.portalIsActive) {
                throw new common_1.ForbiddenException('Customer portal access is pending approval or has been disabled.');
            }
        }
        const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!passwordValid) {
            const newFailedAttempts = user.failedLoginAttempts + 1;
            const shouldLock = newFailedAttempts >= MAX_FAILED_ATTEMPTS;
            await this.prisma.user.update({
                where: { id: user.id },
                data: {
                    failedLoginAttempts: newFailedAttempts,
                    lockedUntil: shouldLock
                        ? new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000)
                        : null,
                },
            });
            if (shouldLock) {
                throw new common_1.ForbiddenException(`Too many failed attempts. Account locked for ${LOCK_DURATION_MINUTES} minutes.`);
            }
            throw new common_1.UnauthorizedException('Invalid username/email or password.');
        }
        await this.prisma.user.update({
            where: { id: user.id },
            data: {
                failedLoginAttempts: 0,
                lockedUntil: null,
                lastLoginAt: new Date(),
            },
        });
        const accessToken = this.generateAccessToken(user.id, user.role);
        const refreshToken = this.generateRefreshToken(user.id);
        const hashedRefresh = await bcrypt.hash(refreshToken, 10);
        await this.prisma.session.create({
            data: {
                userId: user.id,
                refreshToken: hashedRefresh,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                ipAddress,
                userAgent,
            },
        });
        await this.prisma.auditLog.create({
            data: {
                userId: user.id,
                action: 'LOGIN',
                entityType: 'USER',
                entityId: user.id,
                ipAddress,
                userAgent,
            },
        });
        const salesRep = user.role === 'SALES_REP'
            ? await this.prisma.salesRepresentative.findUnique({
                where: { userId: user.id },
                select: { id: true, repCode: true, fullName: true, status: true },
            })
            : null;
        const safeUser = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status,
            ...(salesRep ? { salesRep } : {}),
        };
        return {
            accessToken,
            refreshToken,
            user: safeUser,
        };
    }
    async logout(userId, refreshToken) {
        const sessions = await this.prisma.session.findMany({
            where: { userId, isRevoked: false },
        });
        for (const session of sessions) {
            const matches = await bcrypt.compare(refreshToken, session.refreshToken);
            if (matches) {
                await this.prisma.session.update({
                    where: { id: session.id },
                    data: { isRevoked: true },
                });
                break;
            }
        }
        await this.prisma.auditLog.create({
            data: {
                userId,
                action: 'LOGOUT',
                entityType: 'USER',
                entityId: userId,
            },
        });
    }
    async refreshTokens(refreshToken) {
        let payload;
        try {
            payload = this.jwtService.verify(refreshToken, {
                secret: this.config.get('JWT_REFRESH_SECRET'),
            });
        }
        catch {
            throw new common_1.UnauthorizedException('Invalid refresh token.');
        }
        const sessions = await this.prisma.session.findMany({
            where: { userId: payload.sub, isRevoked: false },
        });
        let validSession = null;
        for (const session of sessions) {
            const matches = await bcrypt.compare(refreshToken, session.refreshToken);
            if (matches && session.expiresAt > new Date()) {
                validSession = session;
                break;
            }
        }
        if (!validSession) {
            throw new common_1.UnauthorizedException('Session expired. Please log in again.');
        }
        const user = await this.prisma.user.findUnique({
            where: { id: payload.sub },
        });
        if (!user || user.status !== 'ACTIVE') {
            throw new common_1.UnauthorizedException('User not found or inactive.');
        }
        const newAccessToken = this.generateAccessToken(user.id, user.role);
        return { accessToken: newAccessToken };
    }
    async getMe(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                employeeId: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                status: true,
                department: true,
                avatarUrl: true,
                avatarColor: true,
                lastLoginAt: true,
                createdAt: true,
                sales_representative: {
                    select: { id: true, repCode: true, fullName: true, status: true },
                },
            },
        });
        if (!user)
            throw new common_1.UnauthorizedException('User not found.');
        const { sales_representative, ...rest } = user;
        return {
            ...rest,
            ...(sales_representative ? { salesRep: sales_representative } : {}),
        };
    }
    async changePassword(userId, dto) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user)
            throw new common_1.UnauthorizedException('User not found.');
        const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
        if (!valid)
            throw new common_1.BadRequestException('Current password is incorrect.');
        if (dto.newPassword === dto.currentPassword) {
            throw new common_1.BadRequestException('New password must be different from current password.');
        }
        const newHash = await bcrypt.hash(dto.newPassword, 12);
        await this.prisma.user.update({
            where: { id: userId },
            data: { passwordHash: newHash },
        });
        await this.prisma.session.updateMany({
            where: { userId },
            data: { isRevoked: true },
        });
        await this.prisma.auditLog.create({
            data: {
                userId,
                action: 'UPDATE',
                entityType: 'USER',
                entityId: userId,
                notes: 'Password changed',
            },
        });
    }
    generateAccessToken(userId, role) {
        return this.jwtService.sign({ sub: userId, role }, {
            secret: this.config.get('JWT_SECRET'),
            expiresIn: this.config.get('JWT_EXPIRES_IN', '15m'),
        });
    }
    generateRefreshToken(userId) {
        return this.jwtService.sign({ sub: userId }, {
            secret: this.config.get('JWT_REFRESH_SECRET'),
            expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', '7d'),
        });
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService,
        config_1.ConfigService])
], AuthService);
//# sourceMappingURL=auth.service.js.map