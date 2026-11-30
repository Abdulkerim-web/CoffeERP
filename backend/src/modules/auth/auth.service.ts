import { Injectable, UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 30;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    // Try to find user by email first, then by employeeId (username)
    let user = await this.prisma.user.findUnique({
      where: { email: dto.identifier.toLowerCase() },
      include: { portal_customer: true },
    });

    // If not found by email, try employeeId (username)
    if (!user) {
      user = await this.prisma.user.findUnique({
        where: { employeeId: dto.identifier.toLowerCase() },
        include: { portal_customer: true },
      });
    }

    if (!user) {
      // Check if this email belongs to a pending or denied customer registration
      const regApp = await this.prisma.customerRegistrationApplication.findFirst({
        where: { email: dto.identifier.toLowerCase().trim() },
        orderBy: { submittedAt: 'desc' },
      });
      if (regApp && (await bcrypt.compare(dto.password, regApp.passwordHash))) {
        if (regApp.status === 'PENDING') {
          throw new ForbiddenException('Your registration is pending manager approval.');
        }
        if (regApp.status === 'DENIED') {
          throw new ForbiddenException('Your registration was not approved. Please contact Flavor Coffee.');
        }
      }
      throw new UnauthorizedException('Invalid username/email or password.');
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000,
      );
      throw new ForbiddenException(
        `Account locked. Try again in ${minutesLeft} minutes.`,
      );
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Account is inactive. Contact administrator.');
    }

    if ((user.role as string) === 'CUSTOMER') {
      if (!user.portal_customer || !user.portal_customer.portalIsActive) {
        throw new ForbiddenException(
          'Customer portal access is pending approval or has been disabled.',
        );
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
        throw new ForbiddenException(
          `Too many failed attempts. Account locked for ${LOCK_DURATION_MINUTES} minutes.`,
        );
      }

      throw new UnauthorizedException('Invalid username/email or password.');
    }

    // Reset failed attempts on success
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    // Generate tokens
    const accessToken = this.generateAccessToken(user.id, user.role);
    const refreshToken = this.generateRefreshToken(user.id);
    const hashedRefresh = await bcrypt.hash(refreshToken, 10);

    // Store session
    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshToken: hashedRefresh,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        ipAddress,
        userAgent,
      },
    });

    // Audit log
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

    const salesRep =
      user.role === 'SALES_REP'
        ? await this.prisma.salesRepresentative.findUnique({
            where: { userId: user.id },
            select: { id: true, repCode: true, fullName: true, status: true },
          })
        : null;

    // Explicit allowlist — never expose passwordHash, MFA secrets, internal flags,
    // employeeId, department, lockedUntil, failedLoginAttempts, or any unapproved field.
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

  async logout(userId: string, refreshToken: string): Promise<void> {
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

  async refreshTokens(refreshToken: string) {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token.');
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
      throw new UnauthorizedException('Session expired. Please log in again.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User not found or inactive.');
    }

    const newAccessToken = this.generateAccessToken(user.id, user.role);
    return { accessToken: newAccessToken };
  }

  async getMe(userId: string) {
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

    if (!user) throw new UnauthorizedException('User not found.');
    const { sales_representative, ...rest } = user;
    return {
      ...rest,
      ...(sales_representative ? { salesRep: sales_representative } : {}),
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found.');

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect.');

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('New password must be different from current password.');
    }

    const newHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    // Revoke all sessions to force re-login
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

  private generateAccessToken(userId: string, role: string): string {
    return this.jwtService.sign(
      { sub: userId, role },
      {
        secret: this.config.get<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '15m') as any,
      },
    );
  }

  private generateRefreshToken(userId: string): string {
    return this.jwtService.sign(
      { sub: userId },
      {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d') as any,
      },
    );
  }
}
